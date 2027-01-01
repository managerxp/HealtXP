// Words and choices behind the 3D pictures. General facts for explaining, not advice.
export const EYE = {
  normal: ["Healthy eye", "Six small muscles turn the eye. Light goes in through the clear window at the front (the cornea) and the dark hole in the middle (the pupil)."],
  inside: ["How we see", "The cornea and the lens bend the light so that it meets on the retina, the thin layer at the back. The optic nerve carries the picture to the brain."],
  cataract: ["Cataract", "The clear lens has become cloudy. Light scatters inside it, so sight is hazy or dim and lights glare."],
  iol: ["After cataract surgery", "The cloudy lens has been taken out and a small clear lens put in its place, inside the thin bag that held the old one. Light can focus again."],
  glaucoma: ["Glaucoma", "The optic nerve is being damaged, often with raised pressure inside the eye. Its centre hollows out as nerve fibres are lost. Side vision usually goes first. Lost sight does not come back, so treatment is to protect what is left."],
  retinopathy: ["Diabetic eye disease", "High blood sugar harms the small blood vessels of the retina. They can leak or bleed, often before sight changes. Controlled sugar and regular eye checks matter."],
  macula: ["Macular degeneration", "The centre of the retina, used for reading and faces, is wearing out with age. Yellow spots collect there, and a patch can be lost. Straight lines that start to look bent need an eye check soon."],
  detachment: ["Retinal detachment", "The retina has torn and come away from the back of the eye. New floaters, flashes of light or a dark curtain are warning signs. It needs urgent treatment."],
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

// [from week, title, about how long, what is happening]
export const STAGES = [
  [4, "Just beginning", "under 1 cm", "The baby is very small. The heart starts to beat at around 6 weeks, and buds appear for arms and legs."],
  [8, "Arms and legs form", "about 2 to 5 cm", "Arms, legs, fingers and toes take shape. The head is large compared with the body."],
  [12, "All the main parts are there", "about 6 to 10 cm", "The main organs have formed and now grow. The baby moves, though it is usually too early to feel it."],
  [16, "First movements", "about 12 to 20 cm", "Many mothers start to feel small movements between 16 and 22 weeks."],
  [20, "Halfway", "about 25 cm, head to heel", "The detailed scan is usually done around now. The baby can begin to hear sounds."],
  [24, "Lungs developing", "about 30 to 35 cm", "The lungs are still getting ready. The eyes begin to open at around 26 weeks."],
  [28, "Putting on weight", "about 37 to 42 cm", "The baby gains weight quickly. Kicks are felt clearly, so tell the doctor if they become fewer."],
  [32, "Turning head down", "about 42 to 47 cm", "Most babies settle head down in these weeks."],
  [37, "Full term", "about 48 to 52 cm", "The baby is ready to be born. Labour usually starts between 37 and 42 weeks."],
];
export const babyStage = (week) => [...STAGES].reverse().find((s) => week >= s[0]) || STAGES[0];

// how the baby or the placenta lies near the end
export const LIE = {
  low: ["Low placenta", "The placenta lies over the way out (placenta praevia). When it is seen low at the 20 week scan, it has usually moved up by the end as the womb grows, so the scan is repeated. If it still covers the way out, the baby is born by caesarean. Any bleeding means coming to the hospital at once, even without pain."],
  breech: ["Bottom first", "The baby sits with the bottom down (breech). About 3 or 4 babies in 100 still lie this way at full term. The doctor may offer to turn the baby gently from outside, and will talk through the safest way to give birth."],
  across: ["Lying across", "The baby lies sideways (transverse). Many turn by themselves before the last weeks. If the baby stays this way, a caesarean is usually needed. If the waters break, come to the hospital at once, because the cord can slip out first."],
};

export const SUGAR = {
  sugar: ["How sugar builds up", "Sugar from food travels in the blood. Insulin, made by the pancreas, moves it into the body's cells. In diabetes there is too little insulin, or it does not work well, so sugar stays in the blood."],
  whole: ["Where it harms", "Over the years, high sugar damages blood vessels and nerves all over the body. The eyes, heart, brain, kidneys and feet are checked most closely."],
  eyes: ["Eyes", "High sugar damages the tiny blood vessels at the back of the eye. It may cause no symptoms at first, so a yearly eye check matters."],
  heart: ["Heart and blood vessels", "It damages the larger vessels too, which raises the chance of a heart attack."],
  brain: ["Brain", "Damaged vessels also raise the chance of a stroke."],
  kidneys: ["Kidneys", "The kidneys' fine filters are slowly harmed. Urine and blood tests find this early."],
  feet: ["Nerves and feet", "Feeling in the feet can fade, and blood flow can drop. A small cut may go unnoticed and heal slowly, so look at your feet every day."],
};
// what to compare in each: the healthy body first, then what diabetes can do
export const SUGAR_MORE = {
  sugar: [
    ["Healthy", "Insulin works like a key. It opens doors in the cells, sugar moves in, and the cells use it for energy."],
    ["Type 1", "Most of the cells that make insulin have been destroyed by the body's own defences. Without insulin the doors stay shut, so insulin has to be taken every day."],
    ["Type 2", "Insulin is there, but the cells answer it weakly, and over time the pancreas may make less. Food, exercise and medicines help the doors open again."],
  ],
  eyes: [["Healthy", "The fine vessels at the back of the eye carry blood without leaking."], ["With diabetes", "Small vessels swell, leak and bleed. If this is found early, treatment can protect sight."]],
  heart: [["Healthy", "Blood moves freely through the arteries that feed the heart."], ["With diabetes", "Fatty build-up forms sooner and can narrow these arteries. Good control of sugar, blood pressure and cholesterol lowers the risk, and so does not smoking."]],
  brain: [["Healthy", "The brain needs a steady flow of blood every second."], ["Stroke", "A clot can block a narrowed artery. A drooping face, a weak arm or unclear speech is an emergency."]],
  kidneys: [["Healthy", "Each kidney has about a million tiny filters. Water and waste pass through into the urine, and protein stays in the blood."], ["With diabetes", "The filters become thick and scarred, and protein leaks into the urine. This can go on for years without symptoms, so a yearly urine test matters."]],
  feet: [["Healthy", "Nerves carry feeling from the toes, and good blood flow helps small cuts heal."], ["With diabetes", "Feeling often fades from the toes upwards, and less blood may reach them. A sore can start without pain. Show any sore to the doctor straight away."]],
};

export const IVF = [
  ["Growing the eggs", "Injections for about 8 to 14 days help several egg sacs grow in the ovaries at once. Scans and blood tests follow their size."],
  ["Collecting the eggs", "Under sedation, a fine needle guided by ultrasound goes through the vagina and draws the eggs out of the sacs."],
  ["Fertilisation", "In the lab, the eggs are joined with sperm. Sometimes one sperm is placed directly inside each egg."],
  ["The embryo grows", "The embryo is kept in an incubator and divides: one cell, then about eight by day 3, then a blastocyst by day 5."],
  ["Embryo transfer", "A thin soft tube places the embryo into the womb. It usually feels like a smear test. Other good embryos can be frozen."],
  ["The pregnancy test", "About two weeks later a blood test shows whether the embryo has settled into the womb. Not every transfer leads to pregnancy."],
];
// the closer looks inside two of the steps
export const IVF_MORE = {
  2: [
    ["In a dish", "Many sperm are placed around the egg. One gets through the clear shell and joins with it."],
    ["One sperm (ICSI)", "The egg is held still with a soft glass holder, and one sperm is placed inside it through a very fine glass needle."],
  ],
  3: [
    ["Day 1", "Two small circles can be seen inside. One comes from the egg and one from the sperm, which shows they have joined."],
    ["Day 2", "The cell has divided. There are usually two to four cells."],
    ["Day 3", "There are usually about six to eight cells. Some embryos are transferred now."],
    ["Day 5", "The embryo is now a blastocyst, a hollow ball of many cells. The group inside grows into the baby, and the outer layer helps form the placenta."],
  ],
};
// where this cycle has reached, from its record
export function ivfStep(cycle) {
  const has = (kind) => cycle?.events?.some((e) => e.kind === kind);
  return has("outcome") ? 5 : has("transfer") ? 4 : cycle?.embryos?.length ? 3 : has("retrieval") ? 2 : 0;
}

export const HEART = {
  normal: ["Healthy heart", "The heart is a muscle that pumps blood all day. The right side sends blood to the lungs to pick up oxygen. The left side sends it to the whole body. Its own arteries run over the surface and feed the muscle."],
  inside: ["Inside the heart", "Blood fills the two upper chambers, passes down through the valves, and is pushed out by the two lower chambers. The valves close behind it, so it moves only one way."],
  narrowed: ["Narrowed artery", "Fatty build-up has narrowed an artery that feeds the heart. The muscle may not get enough blood when it works harder, which can cause chest pain or breathlessness on effort."],
  attack: ["Heart attack", "A clot has blocked the artery, so part of the muscle gets no blood and starts to be harmed within minutes. This is an emergency: the sooner the artery is opened, the more muscle is saved."],
  stent: ["After a stent", "A small balloon has pushed the build-up aside and a fine metal tube, the stent, holds the artery open. Medicines to prevent clots are needed afterwards. Do not stop them without asking the doctor."],
  rhythm: ["Irregular heartbeat (AF)", "In atrial fibrillation the upper chambers quiver instead of squeezing, and the heart beats unevenly. Blood can pool and form clots, so the doctor may advise medicine to lower the chance of a stroke."],
  weak: ["Weak heart (heart failure)", "The muscle has become weak and stretched, so each beat pushes out less blood. This can cause tiredness, breathlessness and swollen legs. Medicines can help the heart work better."],
};

export const BRAIN = {
  normal: ["Healthy brain", "The brain controls movement, feeling, speech, memory and mood. The left side controls the right side of the body, and the right side controls the left."],
  areas: ["What each part does", "Each area leads in certain jobs, but they work together all the time. This is why the signs of a brain problem depend on where it is. In most people speech is led by the left side."],
  inside: ["Inside the brain", "The folded outer layer does the thinking. Below it, bundles of nerve fibres carry messages. The brainstem joins the brain to the spinal cord and keeps breathing and heartbeat going."],
  clot: ["Stroke: blocked artery", "A clot has blocked an artery, so part of the brain gets no blood. A drooping face, a weak arm or slurred speech can be the first signs. This is an emergency: some treatments only work in the first hours."],
  bleed: ["Stroke: bleeding", "A blood vessel has burst, and blood is collecting inside the brain and pressing on it. High blood pressure is a common cause. This is an emergency. Only a scan can tell it from a blocked artery."],
  seizure: ["Epilepsy (seizure)", "In a seizure, many brain cells fire together by mistake. It can start in one area and spread, or begin on both sides at once. Most stop by themselves in a few minutes. One that lasts more than 5 minutes is an emergency."],
  parkinson: ["Parkinson's disease", "Cells deep in the brain that make dopamine are slowly lost. Dopamine helps control movement, so shaking, stiffness and slowness appear. Medicines can make up for some of it."],
  dementia: ["Memory loss (Alzheimer's)", "In Alzheimer's disease, brain cells are slowly lost and the brain shrinks. Memory is often affected first. Some other causes of memory loss can be treated, so tests are needed."],
};

export const EAR = {
  hear: ["How we hear", "Sound goes down the canal and shakes the eardrum. Three tiny bones pass the shaking on to the cochlea, a small spiral filled with fluid. Hair cells inside it turn the movement into signals, and the nerve carries them to the brain."],
  wax: ["Ear wax", "Wax is normal and protects the ear. When it packs the canal, sound is muffled and the ear can feel full. Cotton buds push it deeper. It can be softened with drops, or a doctor can take it out."],
  fluid: ["Fluid behind the eardrum", "The tube from the ear to the nose is not draining, often after a cold, so fluid collects behind the eardrum. Hearing is dull. If it becomes infected, it hurts and there may be fever. It is common in children and often clears by itself, but it should be checked if it stays."],
  hole: ["Hole in the eardrum", "An infection, an injury or a sudden change of pressure can tear the eardrum. Hearing is weaker and the ear may leak. Many small holes close by themselves in some weeks if the ear is kept dry. One that stays may need an operation."],
  inner: ["Hearing loss from the inner ear", "The hair cells in the cochlea are damaged by age, loud noise, illness or some medicines. The wide end, which hears high sounds, usually goes first, so speech sounds unclear. Lost hair cells do not grow back, but a hearing aid can help. If hearing drops suddenly, see a doctor the same day."],
  spin: ["Spinning from loose crystals", "Tiny crystals have slipped into one of the balance canals. When the head moves they drag the fluid along, and the room seems to spin for a short time. A doctor can guide them back out with a few set head movements."],
};

export const SKIN = {
  normal: ["Healthy skin", "The top layer keeps water in and germs out. Below it lie hair roots, oil and sweat glands, nerves and blood vessels, and then a layer of fat. New cells form at the bottom of the top layer and take about a month to reach the surface."],
  acne: ["Acne", "Oil and dead cells block the opening of a hair. Germs grow behind the plug and the skin around it swells, which makes a pimple. A blackhead is a blocked opening that has stayed open. Squeezing can push it deeper and leave a scar. Treatment often needs two months or more to show."],
  eczema: ["Eczema", "The top layer has become leaky, so water escapes and things that irritate get in. The skin is dry, itchy and sore, and may crack or weep. It cannot be caught from someone else. Using a moisturiser every day helps the skin close again, and the doctor may add a cream for bad spells."],
  fungal: ["Fungal infection (ringworm)", "This is a fungus, not a worm. It lives in the dead top layer and spreads outwards, so it often makes an itchy ring with a scaly edge. It can pass on through skin, towels and clothes. Finish the whole treatment even when it looks better. Creams that contain a steroid can make it worse."],
  psoriasis: ["Psoriasis", "The body's defence system makes skin cells grow in days instead of about a month. They pile up into thick patches with silvery scales. It is not an infection and cannot be caught. It comes and goes, and treatment can control it. Tell the doctor about any joint pain."],
  vitiligo: ["Vitiligo", "The cells that give skin its colour have been lost in some places, so white patches appear. It cannot be caught, and it is not caused by food. The patches burn easily in the sun, so protect them. Treatment brings some colour back for many people, but not for everyone."],
};

export const LUNGS = {
  normal: ["Healthy breathing", "Air goes down the windpipe and through smaller and smaller airways to millions of tiny air sacs. There, oxygen passes into the blood and used air comes out. A child's airways are narrow, so even a little swelling or mucus can make breathing hard."],
  asthma: ["Asthma", "The airways are easily upset. Dust, smoke, a cold or exercise can set them off: the muscle around them tightens, the lining swells and mucus collects. The chest feels tight and may whistle. A reliever inhaler relaxes the muscle. A preventer calms the swelling, and works only if it is used every day as the doctor says."],
  bronchiolitis: ["Bronchiolitis", "A virus, common in babies and children under two, makes the smallest airways swell and fill with mucus. It starts like a cold, then come cough, fast breathing and poor feeding. Most get better at home in two to three weeks with small, frequent feeds. Antibiotics do not work on a virus."],
  pneumonia: ["Pneumonia", "Germs have infected part of a lung. The air sacs there fill with fluid, so less oxygen reaches the blood. There may be fever, cough and fast breathing. If the doctor gives antibiotics, finish the full course. Vaccines prevent many cases."],
  stuck: ["Something stuck in the airway", "A small object, here a peanut, has gone down the wrong way. It often lands in the right airway, which is wider and straighter. Sudden choking, or a cough or wheeze that does not go away, may be the only sign. It has to be taken out in hospital. Do not give whole nuts to children under five."],
};

export const TOOTH = {
  normal: ["Healthy tooth", "Hard enamel covers the part you see. Below it is dentine, and in the middle are the nerve and blood vessels. The root sits firmly in the jaw bone, with the gum sealed around the neck."],
  early: ["Early decay", "Acid made by bacteria from sugar has started a hole in the enamel. It usually does not hurt yet. At this stage a small filling is often enough, and very early spots can sometimes be stopped with fluoride and good cleaning."],
  deep: ["Deep decay", "The decay has gone through the enamel and dentine and reached the nerve. Hot, cold or sweet things can hurt, and the pain may come by itself. The tooth often needs a root canal."],
  infected: ["Infected root", "The nerve has died and infection has spread out of the root tip. Pus collects in the bone (an abscess). It needs treatment soon. Swelling of the face, fever, or trouble swallowing or breathing is an emergency."],
  gums: ["Gum disease", "Hard tartar collects at the gum line. The gum becomes red and swollen and bleeds easily, then comes away from the tooth. The bone that holds the tooth slowly wears away, and in time the tooth can loosen. Cleaning and good daily care can stop it getting worse."],
  worn: ["Sensitive tooth", "The gum has drawn back and the root is bare. The root has no enamel, so cold and sweet things are felt by the nerve. Common causes are brushing too hard and gum disease."],
  crack: ["Cracked tooth", "A crack runs down from the biting side. It often hurts when biting, or when letting go of the bite. A crown may hold the tooth together. If the crack goes deep into the root, the tooth may not be saved."],
};

export const KNEE = {
  normal: ["Healthy knee", "The knee joins the thigh bone to the shin bone, with the kneecap in front. Smooth cartilage covers the ends of the bones so they glide as the knee bends."],
  inside: ["Inside the knee", "Two cross ligaments in the middle and two at the sides hold the bones together. Between the bones sit two soft cushions, each called a meniscus, which spread the weight."],
  worn: ["Worn knee (arthritis)", "The smooth cartilage has worn away, often more on one side. Bone can rub on bone and extra bone can grow at the edges. This can cause pain, stiffness and swelling. Exercise and a healthy weight often help."],
  meniscus: ["Torn meniscus", "One of the cushions has torn. This can happen with a sudden twist, or slowly with age. The knee may hurt, swell, catch or lock. Many tears settle without an operation."],
  acl: ["Torn front ligament (ACL)", "The front cross ligament has torn, often from a sudden stop or twist in sport. The shin bone can slide too far forward, so the knee may feel as if it gives way. Exercises help, and some people need an operation."],
  implant: ["Knee replacement", "The worn surfaces are taken off and covered with metal, with hard plastic between them, so bone no longer rubs on bone. It is usually considered when other treatments no longer help enough."],
};

export const SPINE = {
  normal: ["Healthy spine", "The spine is a stack of 24 small bones on the sacrum. Soft discs between them let it bend and take the load. It protects the spinal cord, and nerves leave it at every level."],
  inside: ["Inside the lower back", "Cut through the middle. Each disc has a tough ring around a soft centre. Behind the bones runs the canal with the nerves to the legs, bladder and bowel."],
  slipped: ["Slipped disc", "The soft centre has pushed out through a tear in the ring and presses on a nerve. Pain can run down the leg (sciatica). Most people improve without an operation. Numbness between the legs, new trouble passing urine or stool, or growing leg weakness is an emergency."],
  worn: ["Worn spine (spondylosis)", "Discs become thinner with age, and extra bone can grow at their edges. This is common, and many people have no pain. Sometimes a nerve has too little room, which can cause leg pain. Staying active often helps."],
  fracture: ["Collapsed bone (osteoporosis)", "Weak bone has been pressed down at the front into a wedge. It can happen after a small fall, or even lifting something. It causes sudden back pain or loss of height. Treating weak bones helps prevent the next one."],
  scoliosis: ["Curved spine (scoliosis)", "The spine curves to the side and its bones also turn. It often appears in the growing years, usually without a known cause. Many curves are mild and only need watching. Some need a brace or an operation."],
};
