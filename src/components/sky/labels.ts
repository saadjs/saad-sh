// Order is shared with the training script and the final layer of the model.
export const shapes = [
  "heart",
  "star",
  "moon",
  "sun",
  "butterfly",
  "bird",
  "flower",
  "tree",
  "mushroom",
  "mountain",
  "cloud",
  "lightning",
  "fish",
  "whale",
  "sailboat",
  "hot air balloon",
  "airplane",
  "house",
  "cat",
  "smiley face",
  "crown",
  "rainbow",
  "infinity",
  "circle",
] as const;

export type Shape = (typeof shapes)[number];

// Additional examples help the network reject common unrelated strokes.
export const labels = [...shapes, "triangle", "square", "squiggle", "zigzag", "line"] as const;
