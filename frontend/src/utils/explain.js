// Words and choices behind the 3D eye and pregnancy pictures. General facts for explaining, not advice.
export const EYE = {
  normal: ["Healthy eye", "Light comes through the clear front and the lens, and is focused on the retina at the back. The optic nerve carries the picture to the brain."],
  cataract: ["Cataract", "The clear lens has become cloudy. Light scatters inside it, so sight is hazy or dim and lights glare."],
  iol: ["After cataract surgery", "The cloudy lens is taken out and a small clear artificial lens is put in its place. Light can focus again."],
  glaucoma: ["Glaucoma", "The optic nerve is being damaged, often with raised pressure inside the eye. Side vision is lost first. Lost sight does not come back, so treatment is to protect what is left."],
  retinopathy: ["Diabetic eye disease", "High blood sugar harms the small blood vessels of the retina. They can leak or bleed. Controlled sugar and regular eye checks matter."],
  detachment: ["Retinal detachment", "The retina has come away from the back of the eye. It needs urgent treatment."],
};

// the picture to open first, from the newest slit lamp record
export function eyeCondition(records) {
  const exam = [...(records || [])].filter((r) => r.kind === "slitlamp").sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at))[0]?.details;
  const any = (test) => ["right", "left"].some((e) => exam?.[e] && test(exam[e]));
  if (any((x) => x.retina === "detachment")) return "detachment";
  if (any((x) => /cataract|sclerosis/.test(x.lens))) return "cataract";
  if (any((x) => x.disc === "cupped")) return "glaucoma";
  if (any((x) => x.retina === "diabetic retinopathy")) return "retinopathy";
  if (any((x) => x.lens === "pseudophakia")) return "iol";
  return "normal";
}

// [from week, model, title, about how long, what is happening]
export const STAGES = [
  [4, "w8", "Just beginning", "under 1 cm", "The baby is very small. The heart starts to beat at around 6 weeks, and buds appear for arms and legs."],
  [8, "w8", "Arms and legs form", "about 2 to 5 cm", "Arms, legs, fingers and toes take shape. The head is large compared with the body."],
  [12, "w14", "All the main parts are there", "about 6 to 10 cm", "The main organs have formed and now grow. The baby moves, though it is usually too early to feel it."],
  [16, "w14", "First movements", "about 12 to 20 cm", "Many mothers start to feel small movements between 16 and 22 weeks."],
  [20, "w22", "Halfway", "about 25 cm, head to heel", "The detailed scan is usually done around now. The baby can begin to hear sounds."],
  [24, "w22", "Lungs developing", "about 30 to 35 cm", "The lungs are still getting ready. The eyes begin to open at around 26 weeks."],
  [28, "w34", "Putting on weight", "about 37 to 42 cm", "The baby gains weight quickly. Kicks are felt clearly, so tell the doctor if they become fewer."],
  [32, "w34", "Turning head down", "about 42 to 47 cm", "Most babies settle head down in these weeks."],
  [37, "w34", "Full term", "about 48 to 52 cm", "The baby is ready to be born. Labour usually starts between 37 and 42 weeks."],
];
export const babyStage = (week) => [...STAGES].reverse().find((s) => week >= s[0]) || STAGES[0];
