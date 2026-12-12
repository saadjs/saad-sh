"""Train a small sketch classifier and export the fused, int8-weight network."""
import json
from pathlib import Path
from urllib.parse import quote

import torch
from torch import nn
from torch.nn import functional as F
from torch.nn.utils.fusion import fuse_conv_bn_eval

torch.manual_seed(42)
device = "mps" if torch.backends.mps.is_available() else "cpu"
labels = json.loads(Path("labels.json").read_text())
pixels = torch.stack([
    torch.from_file(quote(label) + ".pixels", size=9000 * 1024, dtype=torch.uint8)
    for label in labels
]).view(len(labels), 9000, 1, 32, 32)
targets = torch.arange(len(labels))[:, None].expand(-1, 9000)
train = pixels[:, :8000].flatten(0, 1).to(device)
truth = targets[:, :8000].flatten().to(device)
held = pixels[:, 8000:].flatten(0, 1).to(device)
expected = targets[:, 8000:].flatten().to(device)


def block(n, m):
    return [nn.Conv2d(n, m, 3, padding=1, bias=False), nn.BatchNorm2d(m),
            nn.ReLU(), nn.MaxPool2d(2)]


net = nn.Sequential(
    *block(1, 12), *block(12, 24), *block(24, 32), nn.Flatten(),
    nn.Linear(512, 64), nn.ReLU(), nn.Dropout(0.25), nn.Linear(64, len(labels))
).to(device)
batch = 512
epochs = 16
optimizer = torch.optim.AdamW(net.parameters(), lr=0.003)
schedule = torch.optim.lr_scheduler.OneCycleLR(
    optimizer, 0.004, epochs=epochs, steps_per_epoch=(len(train) + batch - 1) // batch,
    pct_start=0.12
)


def augment(x):
    # Small rotations, shear, translation and horizontal reflection.
    n = len(x)
    m = torch.randn(n, 2, 3, device=device) * 0.065
    m[:, 0, 0] += torch.randint(2, (n,), device=device) * 2 - 1
    m[:, 1, 1] += 1
    m[:, 1, 0] -= m[:, 0, 1] * m[:, 0, 0]
    grid = F.affine_grid(m, x.size(), align_corners=False)
    return F.grid_sample(x, grid, align_corners=False)


@torch.no_grad()
def evaluate():
    net.eval()
    logits = torch.cat([net(x / 255.) for x in held.split(batch)])
    scores, predictions = logits.softmax(1).max(1)
    correct = (predictions == expected).float()
    print("accuracy", correct.mean().item(), "confident precision",
          correct[scores >= 0.7].mean().item(), "coverage",
          (scores >= 0.7).float().mean().item(), flush=True)
    return correct.view(len(labels), -1).mean(1)


for epoch in range(epochs):
    net.train()
    for indices in torch.randperm(len(train), device=device).split(batch):
        x = augment(train[indices] / 255.)
        loss = F.cross_entropy(net(x), truth[indices])
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        optimizer.step()
        schedule.step()
    print(epoch + 1, end=" ")
    evaluate()

# Store one scale per output channel and fold batch normalization into
# convolution weights. Re-evaluate using exactly the weights shipped.
with open("doodles.bin", "wb") as out:
    for i in [0, 4, 8, 13, 16]:
        if i < 12:
            net[i] = fuse_conv_bn_eval(net[i], net[i+1])
            net[i+1] = nn.Identity()
        layer = net[i]
        w = layer.weight.detach().cpu().flatten(1)
        scale = w.abs().amax(1).clamp_min(1e-9) / 127
        quantized = (w / scale[:, None]).round().to(torch.int8)
        out.write(layer.bias.detach().cpu().numpy().astype("<f4").tobytes())
        out.write(scale.numpy().astype("<f4").tobytes())
        out.write(quantized.numpy().tobytes())
        with torch.no_grad():
            layer.weight.copy_((quantized * scale[:, None]).view_as(layer.weight))

for label, acc in zip(labels, evaluate().tolist()):
    print(label, round(acc, 3))
