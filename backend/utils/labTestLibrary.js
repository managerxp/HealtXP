// Ready-made lab test templates a hospital can import and then edit.
// Reference ranges are common adult values; each lab must check them against its own analyser and kits.
// No child, newborn or pregnancy ranges on purpose: the result screen then shows no normal/abnormal flag.

const r = (min, max) => ({ min: String(min), max: String(max) });
const param = (name, type, extra) => ({
  name, type, unit: '', loincCode: '',
  qualitativeOptions: [], categoricalOptions: [], semiQuantitativeOptions: [], ranges: {}, ...extra,
});
// number with an adult range; pass `female` only when it differs from male
const num = (name, unit, male, female = male) => param(name, 'quantitative', {
  unit,
  ranges: { adultMale: r(...male), adultFemale: r(...female), seniorCitizenMale: r(...male), seniorCitizenFemale: r(...female), useSameRange: false },
});
const reactive = (name) => param(name, 'qualitative', { qualitativeOptions: ['Non-reactive', 'Reactive'] });
const graded = (name) => param(name, 'semi-quantitative', { semiQuantitativeOptions: ['Nil', 'Trace', '1+', '2+', '3+', '4+'] });
const pick = (name, options) => param(name, 'categorical', { categoricalOptions: options });
const test = (category, test_name, parameters) => ({ category, test_name, parameters });

export const LAB_TEST_LIBRARY = [
  test('Haematology', 'Complete Blood Count (CBC)', [
    num('Haemoglobin', 'g/dL', [13, 17], [12, 15]),
    num('Total WBC Count', 'cells/µL', [4000, 11000]),
    num('RBC Count', 'million/µL', [4.5, 5.5], [3.8, 4.8]),
    num('Platelet Count', '/µL', [150000, 410000]),
    num('Haematocrit (PCV)', '%', [40, 50], [36, 46]),
    num('MCV', 'fL', [83, 101]),
    num('MCH', 'pg', [27, 32]),
    num('MCHC', 'g/dL', [31.5, 34.5]),
    num('RDW-CV', '%', [11.6, 14]),
    num('Neutrophils', '%', [40, 80]),
    num('Lymphocytes', '%', [20, 40]),
    num('Monocytes', '%', [2, 10]),
    num('Eosinophils', '%', [1, 6]),
    num('Basophils', '%', [0, 2]),
  ]),
  test('Haematology', 'ESR', [num('ESR', 'mm/hr', [0, 15], [0, 20])]),
  test('Haematology', 'Blood Group & Rh', [pick('ABO Group', ['A', 'B', 'AB', 'O']), pick('Rh Type', ['Positive', 'Negative'])]),
  test('Biochemistry', 'Fasting Blood Sugar', [num('Glucose (Fasting)', 'mg/dL', [70, 99])]),
  test('Biochemistry', 'Post Prandial Blood Sugar', [num('Glucose (2 hr PP)', 'mg/dL', [70, 139])]),
  test('Biochemistry', 'HbA1c', [num('HbA1c', '%', [4, 5.6])]),
  test('Biochemistry', 'Lipid Profile', [
    num('Total Cholesterol', 'mg/dL', [0, 199]),
    num('Triglycerides', 'mg/dL', [0, 149]),
    num('HDL Cholesterol', 'mg/dL', [40, ''], [50, '']),
    num('LDL Cholesterol', 'mg/dL', [0, 99]),
    num('VLDL Cholesterol', 'mg/dL', [5, 40]),
  ]),
  test('Biochemistry', 'Liver Function Test (LFT)', [
    num('Total Bilirubin', 'mg/dL', [0.3, 1.2]),
    num('Direct Bilirubin', 'mg/dL', [0, 0.3]),
    num('SGPT (ALT)', 'U/L', [7, 56]),
    num('SGOT (AST)', 'U/L', [10, 40]),
    num('Alkaline Phosphatase', 'U/L', [44, 147]),
    num('Total Protein', 'g/dL', [6, 8.3]),
    num('Albumin', 'g/dL', [3.5, 5]),
    num('Globulin', 'g/dL', [2, 3.5]),
  ]),
  test('Biochemistry', 'Kidney Function Test (KFT)', [
    num('Blood Urea', 'mg/dL', [15, 40]),
    num('Serum Creatinine', 'mg/dL', [0.7, 1.3], [0.6, 1.1]),
    num('Uric Acid', 'mg/dL', [3.5, 7.2], [2.6, 6]),
  ]),
  test('Biochemistry', 'Serum Electrolytes', [
    num('Sodium', 'mmol/L', [135, 145]),
    num('Potassium', 'mmol/L', [3.5, 5.1]),
    num('Chloride', 'mmol/L', [98, 107]),
  ]),
  test('Hormones', 'Thyroid Profile (T3, T4, TSH)', [
    num('T3 (Total)', 'ng/dL', [80, 200]),
    num('T4 (Total)', 'µg/dL', [5.1, 14.1]),
    num('TSH', 'µIU/mL', [0.4, 4]),
  ]),
  test('Serology', 'C-Reactive Protein (CRP)', [num('CRP', 'mg/L', [0, 6])]),
  test('Serology', 'HIV I & II Screening', [reactive('HIV I & II Antibody')]),
  test('Serology', 'HBsAg', [reactive('HBsAg')]),
  test('Serology', 'HCV Antibody', [reactive('Anti-HCV')]),
  test('Clinical Pathology', 'Urine Routine Examination', [
    pick('Colour', ['Pale yellow', 'Yellow', 'Dark yellow', 'Amber', 'Red', 'Other']),
    pick('Appearance', ['Clear', 'Slightly turbid', 'Turbid']),
    num('pH', '', [4.5, 8]),
    num('Specific Gravity', '', [1.005, 1.03]),
    graded('Protein'),
    graded('Glucose'),
    graded('Ketones'),
    num('Pus Cells', '/hpf', [0, 5]),
    num('Red Blood Cells', '/hpf', [0, 2]),
  ]),
];
