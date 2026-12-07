// Free HSN Codes and Categories Service
// Fetches from public open dataset with comprehensive fallback for hospital, medical, and general inventory

const FREE_HSN_API_URL =
  "https://raw.githubusercontent.com/datasets/harmonized-system/master/data/harmonized-system.csv";

// Curated hospital, healthcare, medical and general inventory categories & codes
const DEFAULT_HSN_CATEGORIES = [
  {
    id: "30",
    name: "Pharmaceutical Products (Medicines, Vaccines & Drugs)",
    description: "Tablets, capsules, syrups, injections, vaccines, human blood, surgical dressings",
  },
  {
    id: "90",
    name: "Medical, Surgical & Diagnostic Instruments & Equipment",
    description: "Surgical tools, diagnostic monitors, syringes, catheters, orthopaedic implants, X-ray",
  },
  {
    id: "40",
    name: "Rubber Articles & Gloves",
    description: "Surgical gloves, examination gloves, rubber tubing, hot water bottles",
  },
  {
    id: "39",
    name: "Plastics & Laboratory Consumables",
    description: "Disposable syringes, IV sets, urine bags, test tubes, petri dishes, containers",
  },
  {
    id: "38",
    name: "Chemicals, Disinfectants & Reagents",
    description: "Hospital disinfectants, sanitizers, diagnostic reagents, culture media",
  },
  {
    id: "63",
    name: "Hospital Textiles, Bedding, Linen & PPE",
    description: "Surgical face masks, PPE kits, hospital bed sheets, patient gowns, drapes",
  },
  {
    id: "94",
    name: "Hospital Furniture & Examination Fixtures",
    description: "ICU beds, examination tables, stretchers, bedside lockers, OT lights",
  },
  {
    id: "28",
    name: "Medical Gases & Inorganic Chemicals",
    description: "Medical oxygen, nitrous oxide, nitrogen, pure inorganic compounds",
  },
  {
    id: "34",
    name: "Soaps, Cleansers & Sanitizing Preparations",
    description: "Antibacterial handwash, surgical soap scrubs, surface disinfectants",
  },
  {
    id: "48",
    name: "Paper & Medical Records Stationery",
    description: "Prescription pads, patient case files, registers, billing paper rolls",
  },
  {
    id: "84",
    name: "Autoclaves, Sterilizers & Laboratory Machinery",
    description: "Centrifuges, autoclaves, steam sterilizers, water distillers",
  },
  {
    id: "21",
    name: "Clinical Nutrition & Dietary Supplements",
    description: "Protein supplements, infant food, parenteral clinical nutrition",
  },
];

const DEFAULT_HSN_CODES = [
  // Chapter 30: Pharmaceuticals
  {
    code: "3004",
    name: "Medicaments (Medicines, Tablets, Capsules, Syrups, Injections for therapeutic uses)",
    categoryId: "30",
  },
  {
    code: "300490",
    name: "Other Medicaments (Paracetamol, Antibiotics, Pain Relievers, Antacids, Cardiovascular)",
    categoryId: "30",
  },
  {
    code: "3002",
    name: "Human Blood, Vaccines, Antisera, Toxins & Microbial Cultures",
    categoryId: "30",
  },
  {
    code: "3005",
    name: "Wadding, Gauze, Bandages, Surgical Dressings, Adhesive Plasters & Poultices",
    categoryId: "30",
  },
  {
    code: "3006",
    name: "Pharmaceutical Goods (Sterile Surgical Catgut, Sutures, Dental Cements, First Aid Kits)",
    categoryId: "30",
  },
  {
    code: "3003",
    name: "Medicaments consisting of two or more constituents mixed together (Bulk formulations)",
    categoryId: "30",
  },
  {
    code: "3001",
    name: "Glands & Organs for organo-therapeutic uses, Heparin and its salts",
    categoryId: "30",
  },

  // Chapter 90: Medical & Surgical Instruments
  {
    code: "9018",
    name: "Instruments & Appliances used in Medical, Surgical, Dental or Veterinary Sciences",
    categoryId: "90",
  },
  {
    code: "901811",
    name: "Electro-cardiographs (ECG Machines & Accessories)",
    categoryId: "90",
  },
  {
    code: "901812",
    name: "Ultrasonic Scanning Apparatus (Ultrasound Machines & Probes)",
    categoryId: "90",
  },
  {
    code: "901819",
    name: "Patient Monitoring Systems, Pulse Oximeters, Defibrillators & EEG",
    categoryId: "90",
  },
  {
    code: "901831",
    name: "Syringes, with or without needles (Disposable & Reusable)",
    categoryId: "90",
  },
  {
    code: "901832",
    name: "Tubular Metal Needles & Needles for Sutures",
    categoryId: "90",
  },
  {
    code: "901839",
    name: "Catheters, Cannulae, IV Infusion Sets & Suction Tubes",
    categoryId: "90",
  },
  {
    code: "901890",
    name: "Surgical Instruments (Forceps, Scalpels, Scissors, Retractors, Endoscopes, Clamps)",
    categoryId: "90",
  },
  {
    code: "9019",
    name: "Mechano-therapy, Oxygen Therapy, Aerosol Therapy & Artificial Respiration (Ventilators)",
    categoryId: "90",
  },
  {
    code: "9020",
    name: "Other Breathing Appliances & Gas Masks (BiPAP, CPAP, Resuscitators)",
    categoryId: "90",
  },
  {
    code: "9021",
    name: "Orthopaedic Appliances, Splints, Artificial Limbs, Pacemakers & Bone Screws / Plates",
    categoryId: "90",
  },
  {
    code: "9022",
    name: "X-ray Apparatus, CT Scanners, Radiography & Radiation Therapy Equipment",
    categoryId: "90",
  },
  {
    code: "9025",
    name: "Clinical Thermometers, Digital Thermometers & Barometers",
    categoryId: "90",
  },
  {
    code: "9027",
    name: "Instruments for Chemical/Blood Analysis (Hematology Analyzers, Biochemistry Analyzers)",
    categoryId: "90",
  },

  // Chapter 40: Rubber
  {
    code: "4015",
    name: "Surgical & Medical Examination Gloves of Vulcanised Rubber",
    categoryId: "40",
  },
  {
    code: "401511",
    name: "Surgical Gloves (Sterile Powdered / Powder-free)",
    categoryId: "40",
  },
  {
    code: "401519",
    name: "Examination Gloves (Nitrile, Latex, Rubber)",
    categoryId: "40",
  },
  {
    code: "4014",
    name: "Hygienic or Pharmaceutical Articles of Vulcanised Rubber (Hot water bags, Ice bags, Teats)",
    categoryId: "40",
  },

  // Chapter 39: Plastics
  {
    code: "3926",
    name: "Other Articles of Plastics (Laboratory Ware, Urine Drainage Bags, Speculum, Aprons)",
    categoryId: "39",
  },
  {
    code: "392690",
    name: "Plastic Medical Disposables (Sterile Petri Dishes, Swabs, Test Tube Racks, Face Shields)",
    categoryId: "39",
  },
  {
    code: "3923",
    name: "Plastic Containers for Conveyance (Specimen Bottles, Bio-waste Sharps Containers)",
    categoryId: "39",
  },

  // Chapter 38: Chemicals & Disinfectants
  {
    code: "3808",
    name: "Hospital Disinfectants, Antiseptics, Sterilizing Solutions & Hand Sanitizers",
    categoryId: "38",
  },
  {
    code: "380894",
    name: "Disinfectants (Glutaraldehyde, Sodium Hypochlorite, Hydrogen Peroxide, Chlorhexidine)",
    categoryId: "38",
  },
  {
    code: "3821",
    name: "Prepared Culture Media for Development of Micro-organisms (Blood Agar, Nutrient Broth)",
    categoryId: "38",
  },
  {
    code: "3822",
    name: "Diagnostic or Laboratory Reagents (Rapid Test Kits, Blood Typing Reagents, Calibrators)",
    categoryId: "38",
  },

  // Chapter 63: Textiles & PPE
  {
    code: "6307",
    name: "Other Made-up Articles (Surgical Face Masks, N95 Masks, Disposable PPE Gowns, Drapes)",
    categoryId: "63",
  },
  {
    code: "630790",
    name: "Surgical Face Masks 3-Ply, Tie-on & Ear-loop Masks, Shoe Covers, Surgeon Caps",
    categoryId: "63",
  },
  {
    code: "6302",
    name: "Hospital Bed Linen (Bed Sheets, Draw Sheets, Blanket Covers, Pillow Slips)",
    categoryId: "63",
  },
  {
    code: "6210",
    name: "Medical Protective Garments, Isolation Gowns, Scrub Suits",
    categoryId: "63",
  },

  // Chapter 94: Hospital Furniture
  {
    code: "9402",
    name: "Medical, Surgical, Dental or Veterinary Furniture (ICU Electric Beds, Stretchers, OT Tables)",
    categoryId: "94",
  },
  {
    code: "9403",
    name: "Hospital Bedside Lockers, Overbed Tables, IV Saline Stands, Medical Trolleys",
    categoryId: "94",
  },
  {
    code: "9405",
    name: "Shadowless Operating Theatre Lamps & Minor Surgical Lights",
    categoryId: "94",
  },

  // Chapter 28: Medical Gases
  {
    code: "2804",
    name: "Medical Oxygen Gas (Liquid / Compressed Cylinders), Nitrogen Gas",
    categoryId: "28",
  },
  {
    code: "2811",
    name: "Nitrous Oxide (Anesthetic Gas)",
    categoryId: "28",
  },
  {
    code: "2905",
    name: "Isopropyl Alcohol (IPA / Rubbing Alcohol 70%), Ethanol",
    categoryId: "28",
  },

  // Chapter 34: Soaps & Cleaning
  {
    code: "3401",
    name: "Antibacterial Liquid Handwash, Medicated Soaps, Surgical Scrub Solutions",
    categoryId: "34",
  },
  {
    code: "3402",
    name: "Hospital Floor Cleaners, Surface Detergents & Enzymatic Cleaners",
    categoryId: "34",
  },

  // Chapter 48: Paper & Records
  {
    code: "4820",
    name: "Hospital Registers, Admission Records, Prescription Pads, Case Sheet Folders",
    categoryId: "48",
  },
  {
    code: "4802",
    name: "ECG Thermal Recording Paper Rolls, USG Thermal Film, A4 Copier Paper",
    categoryId: "48",
  },

  // Chapter 84: Machinery & Sterilization
  {
    code: "8419",
    name: "Autoclaves, Horizontal Steam Sterilizers, Medical Distilled Water Plants",
    categoryId: "84",
  },
  {
    code: "8421",
    name: "Centrifuges for Clinical Laboratories, Hemodialysis Blood Filters & Purifiers",
    categoryId: "84",
  },

  // Chapter 21: Nutrition
  {
    code: "2106",
    name: "Dietary Nutritional Formulations, Oral Rehydration Salts (ORS), Protein Powders",
    categoryId: "21",
  },
];

// In-memory cache for fast reuse
let cachedCategories = [...DEFAULT_HSN_CATEGORIES];
let cachedCodes = [...DEFAULT_HSN_CODES];
let isFetched = false;

// Simple CSV parser for Harmonized System dataset
function parseCsvLine(text) {
  const result = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (inQuotes && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

/**
 * Fetch HSN data from free open dataset on GitHub.
 * Returns parsed categories and codes, falling back gracefully to curated dataset.
 */
export async function fetchHsnData() {
  if (isFetched && cachedCategories.length > DEFAULT_HSN_CATEGORIES.length) {
    return { categories: cachedCategories, codes: cachedCodes };
  }

  try {
    const response = await fetch(FREE_HSN_API_URL, {
      method: "GET",
      headers: { Accept: "text/plain" },
    });

    if (!response.ok) {
      throw new Error(`Failed to load HSN open dataset: ${response.status}`);
    }

    const csvText = await response.text();
    const lines = csvText.split(/\r?\n/);
    if (lines.length <= 1) {
      return { categories: cachedCategories, codes: cachedCodes };
    }

    const categoryMap = new Map();
    const codesList = [...DEFAULT_HSN_CODES];
    const existingCodeSet = new Set(DEFAULT_HSN_CODES.map((c) => c.code));

    // Seed with defaults
    DEFAULT_HSN_CATEGORIES.forEach((cat) => {
      categoryMap.set(cat.id, cat);
    });

    // Parse CSV lines: section,hscode,description,parent,level
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const cols = parseCsvLine(line);
      if (cols.length < 5) continue;

      const [section, hscode, description, parent, level] = cols;
      if (!hscode || !description) continue;

      // Clean hscode
      const cleanCode = hscode.replace(/\D/g, "");

      // Level 2 indicates chapter (Category)
      if (level === "2" && cleanCode.length === 2) {
        if (!categoryMap.has(cleanCode)) {
          categoryMap.set(cleanCode, {
            id: cleanCode,
            name: `Chapter ${cleanCode}: ${description}`,
            description: description,
          });
        }
      }

      // Level 4 or 6 indicates headings/subheadings (HSN Codes)
      if ((level === "4" || level === "6") && cleanCode.length >= 4) {
        const catId = cleanCode.substring(0, 2);
        if (!existingCodeSet.has(cleanCode)) {
          existingCodeSet.add(cleanCode);
          codesList.push({
            code: cleanCode,
            name: description,
            categoryId: catId,
          });
        }
      }
    }

    cachedCategories = Array.from(categoryMap.values()).sort((a, b) => {
      const idA = parseInt(a.id, 10) || 999;
      const idB = parseInt(b.id, 10) || 999;
      return idA - idB;
    });

    cachedCodes = codesList;
    isFetched = true;

    return { categories: cachedCategories, codes: cachedCodes };
  } catch (err) {
    console.warn("Using offline HSN catalog due to network/API status:", err.message);
    isFetched = true;
    return { categories: cachedCategories, codes: cachedCodes };
  }
}

/**
 * Get all available HSN Categories
 */
export function getHsnCategories() {
  return cachedCategories;
}

/**
 * Get HSN Codes for a specific Category ID (Chapter)
 */
export function getHsnCodesByCategory(categoryId) {
  if (!categoryId) return cachedCodes;
  const targetId = String(categoryId).padStart(2, "0");
  return cachedCodes.filter(
    (item) => String(item.categoryId).padStart(2, "0") === targetId
  );
}

/**
 * Search HSN Codes by keyword (searches code and description/name)
 */
export function searchHsnCodes(query, categoryId = null) {
  const q = (query || "").trim().toLowerCase();
  let list = cachedCodes;
  if (categoryId) {
    const targetId = String(categoryId).padStart(2, "0");
    list = list.filter(
      (item) => String(item.categoryId).padStart(2, "0") === targetId
    );
  }

  if (!q) return list;

  return list.filter(
    (item) =>
      item.code.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q)
  );
}

/**
 * Find HSN item by exact code
 */
export function findHsnByCode(code) {
  if (!code) return null;
  const clean = String(code).trim();
  return cachedCodes.find((item) => item.code === clean) || null;
}
