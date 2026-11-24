// How each state treats pre-tax payroll deductions, merged into the state rules by
// src/us-states.mjs and applied by src/us-federal.mjs (usPaycheck). income: which of a
// traditional 401(k) (k401), cafeteria-plan health premiums (sec125) and payroll HSA
// contributions (hsa) reduce state taxable wages; payroll: which reduce the base of the
// state's employee payroll contributions. Researched 2026-11-24 from the sources listed.

const FED = { k401: true, sec125: true, hsa: true };

export const pretax = {
  AL: {
    income: { ...FED },
    note: 'Alabama gives HSA contributions a deduction (Ala. Code 40-18-15.6, since 2018) rather than an exclusion, with the same effect.',
    sources: [
      ['Alabama DOR FAQ: Does Alabama allow an adjustment to a Health Savings Account (HSA) like the IRS?', 'https://www.revenue.alabama.gov/faqs/does-alabama-allow-an-adjustment-to-a-health-savings-account-hsa-like-the-irs'],
    ],
  },
  AK: {
    noIncomeTax: true,
    income: null,
    payroll: { k401: true, sec125: true },
    note: 'Alaska\'s employee unemployment contribution is charged on wages after 401(k) deferrals and section 125 health premiums, which Alaska law excludes from wages.',
    sources: [
      ['Alaska DOLWD: Employment Security Tax Handbook (Retirement Plans; Section 125 Cafeteria Plans)', 'https://labor.alaska.gov/estax/documents/taxbook.pdf'],
      ['Alaska DOLWD: ES Tax FAQ, Wages and Deductions (401(k) not reportable)', 'https://dol.alaska.gov/estax/faq/WagesDeductions.htm'],
    ],
  },
  AZ: {
    income: { ...FED },
    sources: [['Arizona DOR: 2025 Form 140 Resident Instructions', 'https://azdor.gov/sites/default/files/document/FORMS_INDIVIDUAL_2025_140i.pdf']],
  },
  AR: {
    income: { ...FED },
    sources: [
      ['Arkansas DFA: Comprehensive Individual Income Tax Regulations 1997-4', 'https://dfa.arkansas.gov/wp-content/uploads/it1997_4.pdf'],
      ['Arkansas DFA: 2025 AR1000F/AR1000NR Instructions', 'https://www.dfa.arkansas.gov/wp-content/uploads/2025_AR1000F_and_AR1000NR_Instructions.pdf'],
      ['Arkansas DFA: Subject 304, Medical and Health Savings Accounts', 'https://dfa.arkansas.gov/wp-content/uploads/304-MSAHSA.pdf'],
    ],
    unverified: ['income.hsa'],
  },
  CA: {
    income: { k401: true, sec125: true, hsa: false },
    payroll: { k401: false, sec125: true },
    note: 'California taxes HSA contributions, and its SDI (1.3% in 2026, no wage cap) is charged on wages before 401(k) deferrals but after section 125 health premiums.',
    sources: [
      ['California EDD: Types of Payments (DE 231TP) - cafeteria plan, HSA and 401(k) rows', 'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de231tp.pdf'],
      ['California EDD: 2025 California Employer\'s Guide (DE 44)', 'https://edd.ca.gov/siteassets/files/pdf_pub_ctr/de44.pdf'],
      ['California FTB: Bill analysis AB 781 (HSA conformity; bill failed Feb 2026)', 'https://www.ftb.ca.gov/tax-pros/law/legislation/2025-2026/AB781-032825.pdf'],
    ],
  },
  CO: {
    income: { ...FED },
    payroll: { k401: false, sec125: false },
    note: 'Colorado FAMLI premiums are charged on gross pay as shown on the pay stub, before 401(k) and section 125 deductions.',
    sources: [
      ['Colorado DOR: 2025 Individual Income Tax Filing Guide (Book 104)', 'https://tax.colorado.gov/sites/tax/files/documents/Book104_2025.pdf'],
      ['Colorado FAMLI: Employers page, Definition of Wages ("gross wages" on the pay stub)', 'https://famli.colorado.gov/employers'],
      ['Colorado FAMLI: What to know about new FAMLI rules on wages (Aug 2023)', 'https://famli.colorado.gov/news-article/what-to-know-about-new-famli-rules-on-wages-and-local-governments'],
    ],
  },
  CT: {
    income: { ...FED },
    payroll: { k401: false, sec125: true },
    sources: [
      ['Connecticut DRS: 2025 CT-1040 Instructions', 'https://portal.ct.gov/-/media/drs/forms/2025/income/2025-ct-1040-instructions_1225.pdf'],
      ['CT Paid Leave Authority: FAQ (0.5% applies to FICA / W-2 box 3 wages; cafeteria plans)', 'https://www.ctpaidleave.org/resources-and-guides/frequently-asked-questions'],
    ],
  },
  DE: {
    income: { ...FED },
    payroll: { k401: false, sec125: true },
    sources: [
      ['Delaware Division of Revenue: 2025 PIT-RES Instructions', 'https://revenuefiles.delaware.gov/2025/PITForms_Instructions/Instructions/PIT-RES_Instructions_2025-01.pdf'],
      ['Delaware DOL: Paid Leave regulations, 19 DE Admin. Code 1401 (contributions on "Delaware FICA" wages, 6.4.5)', 'https://laborfiles.delaware.gov/main/pfl/Regulations.pdf'],
    ],
  },
  DC: {
    income: { ...FED },
    sources: [['DC OTR: 2025 D-40 Individual Income Tax Forms and Instructions', 'https://otr.cfo.dc.gov/sites/default/files/dc/sites/otr/publication/attachments/2025_D40_Book_082026_v1.pdf']],
  },
  FL: { noIncomeTax: true, income: null, sources: [] },
  GA: {
    income: { ...FED },
    sources: [['Georgia DOR: 2025 IT-511 Individual Income Tax Booklet', 'https://dor.georgia.gov/document/document/2025-it-511-individual-income-tax-booklet/download']],
  },
  HI: {
    income: { ...FED },
    payroll: { k401: false, sec125: false },
    note: 'Hawaii TDI wages exclude only the payments listed in HRS 383-11, which has no section 125 exclusion, so 401(k) and section 125 amounts likely stay in the TDI base (unconfirmed).',
    sources: [
      ['Hawaii Revised Statutes 235-2.3 (IRC conformity; IRC 125, 223, 401(k) operative)', 'https://data.capitol.hawaii.gov/hrscurrent/Vol04_Ch0201-0257/HRS0235/HRS_0235-0002_0003.htm'],
      ['Hawaii Revised Statutes 392-3 (TDI definition of wages)', 'https://data.capitol.hawaii.gov/hrscurrent/Vol07_Ch0346-0398/HRS0392/HRS_0392-0003.htm'],
      ['Hawaii Revised Statutes 383-11 (excluded payments)', 'https://data.capitol.hawaii.gov/hrscurrent/Vol07_Ch0346-0398/HRS0383/HRS_0383-0011.htm'],
    ],
    unverified: ['payroll.k401', 'payroll.sec125'],
  },
  ID: {
    income: { ...FED },
    sources: [['Idaho State Tax Commission: 2025 Individual Income Tax Forms and Instructions (EIN00046)', 'https://tax.idaho.gov/document-mngr/forms_EIN00046']],
  },
  IL: {
    income: { ...FED },
    sources: [
      ['Illinois DOR: 2025 IL-1040 Instructions', 'https://tax.illinois.gov/forms/incometax/currentyear/individual/il-1040-instr.html'],
      ['Illinois DOR: 2025 Schedule M Instructions', 'https://tax.illinois.gov/forms/incometax/currentyear/individual/il-1040-schedule-m-instr.html'],
    ],
  },
  IN: {
    income: { ...FED },
    sources: [['Indiana DOR: 2025 IT-40 Booklet', 'https://forms.in.gov/Download.aspx?id=16915']],
  },
  IA: {
    income: { ...FED },
    sources: [
      ['Iowa DOR: IA 1040 Expanded Instructions - IRC conformity', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/conformity-irc'],
      ['Iowa DOR: IA 1040 Schedule 1 instructions', 'https://revenue.iowa.gov/taxes/tax-guidance/individual-income-tax/1040-expanded-instructions/ia-1040-schedule-1'],
    ],
  },
  KS: {
    income: { ...FED },
    sources: [['Kansas DOR: 2025 Individual Income Tax booklet (K-40, Schedule S)', 'https://www.ksrevenue.gov/pdf/ip25.pdf']],
  },
  KY: {
    income: { ...FED },
    sources: [['Kentucky DOR: 2025 Form 740 Instruction Packet', 'https://revenue.ky.gov/Forms/740%20Packet%20Instructions.pdf']],
  },
  LA: {
    income: { ...FED },
    sources: [['Louisiana DOR: 2025 IT-540 Instructions', 'https://dam.ldr.la.gov/taxforms/IT540i-WEB-2025-Revised-7-26.pdf']],
  },
  ME: {
    income: { ...FED },
    payroll: { k401: false, sec125: true },
    sources: [
      ['Maine Revenue Services: 2025 Form 1040ME General Instructions', 'https://www.maine.gov/revenue/sites/maine.gov.revenue/files/inline-files/25_1040me_gen_instr_w_cover_pg.pdf'],
      ['Maine DOL Paid Leave: Employer FAQ, July 2026 (Q8: total subject wages exclude the same payments as state UI and FUTA)', 'https://www.maine.gov/paidleave/docs/2026/employers/faq/employerFAQenglish.pdf'],
    ],
  },
  MD: {
    income: { ...FED },
    note: 'Maryland FAMLI payroll contributions do not start until January 1, 2027, so there is no employee contribution in 2026.',
    sources: [
      ['Comptroller of Maryland: 2025 Resident Income Tax Instruction Booklet', 'https://www.marylandcomptroller.gov/content/dam/mdcomp/tax/instructions/2025/resident-booklet.pdf'],
      ['Maryland Department of Labor: FAMLI contributions FAQ (deductions begin Jan 1, 2027)', 'https://paidleave.maryland.gov/about-the-program/frequently-asked-questions/contributions/'],
    ],
  },
  MA: {
    income: { ...FED },
    payroll: { k401: false, sec125: false },
    note: 'Massachusetts PFML contributions apply to employee salary-reduction payments into a cafeteria plan, so section 125 health premiums do not lower the PFML base (the state lists 403(b) payments as not subject).',
    sources: [
      ['Mass. DOR: Tax Treatment of Non-Government Pensions (401(k) elective deferrals excluded as federally)', 'https://www.mass.gov/info-details/tax-treatment-of-non-government-pensions'],
      ['Mass. DOR: Medical-Related Deductions (conforms to IRC 223 HSA deduction)', 'https://www.mass.gov/info-details/medical-related-deductions'],
      ['Mass. DFML: Wages subject to PFML contributions and how to report', 'https://www.mass.gov/info-details/wages-subject-to-paid-family-and-medical-leave-pfml-contributions-and-how-to-report'],
    ],
  },
  MI: {
    income: { ...FED },
    sources: [['Michigan Treasury: 2025 MI-1040 Instruction Book', 'https://www.michigan.gov/taxes/-/media/Project/Websites/taxes/Forms/IIT/TY2025/MI-1040-Book.pdf']],
  },
  MN: {
    income: { ...FED },
    payroll: { k401: false, sec125: false },
    note: 'Minnesota Paid Leave premiums use the UI definition of wages, which keeps 401(k) and section 125 salary reductions in wages.',
    sources: [
      ['Minnesota DOR: 2025 Form M1 Instructions', 'https://www.revenue.state.mn.us/sites/default/files/2026-10/m1-inst-25.pdf'],
      ['Minn. Stat. 268B.01 (Paid Leave "wages" = 268.035 subd. 29)', 'https://www.revisor.mn.gov/statutes/cite/268B.01'],
      ['Minn. Stat. 268.035 subd. 29(b) (401(k) and section 125 salary reductions remain wages)', 'https://www.revisor.mn.gov/statutes/cite/268.035'],
      ['Minnesota Paid Leave: Premium rate and contributions', 'https://pl.mn.gov/resources/calculators/premium-rate-and-contributions'],
    ],
  },
  MS: {
    income: { ...FED },
    sources: [
      ['Mississippi DOR: 2024 Resident Individual Income Tax Instructions (Form 80-100)', 'https://www.dor.ms.gov/sites/default/files/tax-forms/individual/80100241.pdf'],
      ['Mississippi DOR: Withholding Tax FAQs', 'https://dor.ms.gov/node/228'],
    ],
    unverified: ['income.sec125'],
  },
  MO: {
    income: { ...FED },
    sources: [['Missouri DOR: 2025 MO-1040 Instructions', 'https://dor.mo.gov/forms/MO-1040%20Instructions_2025.pdf']],
  },
  MT: {
    income: { ...FED },
    sources: [['Montana DOR: 2025 Form 2 Instructions', 'https://revenuefiles.mt.gov/files/Forms/Montana-Individual-Income-Tax-Return-Form-2-Instructions/2025_Montana_Individual_Income_Tax_Return_Form_2_Instructions.pdf']],
  },
  NE: {
    income: { ...FED },
    sources: [['Nebraska DOR: 2025 Individual Income Tax Booklet', 'https://revenue.nebraska.gov/sites/default/files/doc/tax-forms/2025/f_Individual_Income_Tax_Booklet.pdf']],
  },
  NV: { noIncomeTax: true, income: null, sources: [] },
  NH: { noIncomeTax: true, income: null, sources: [] },
  NJ: {
    income: { k401: true, sec125: false, hsa: false },
    payroll: { k401: false, sec125: false },
    note: 'New Jersey taxes section 125 health premiums and HSA contributions taken by salary reduction (and 403(b)/457 deferrals; only 401(k) is excluded), and UI/TDI/FLI are charged before 401(k) and cafeteria deductions.',
    sources: [
      ['NJ Division of Taxation: TB-39(R) Cafeteria Plans (salary-reduction benefits taxable; 401(k) follows federal)', 'https://nj.gov/treasury/taxation/pdf/pubs/tb/tb39r.pdf'],
      ['NJ Division of Taxation: Retirement/deferred compensation (403(b) and 457 contributions not excludable)', 'https://www.nj.gov/treasury/taxation/njit5.shtml'],
      ['NJ DOL: Employer Accounts Guide, section 4 (401(k) and section 125 amounts are taxable remuneration for UI/TDI/FLI)', 'https://nj.gov/labor/ea/assets/PDFs/EmployerAcctsGuide.pdf'],
    ],
  },
  NM: {
    income: { ...FED },
    sources: [['NM Taxation & Revenue: Instructions for 2025 PIT-1', 'https://klvg4oyd4j.execute-api.us-west-2.amazonaws.com/prod/PublicFiles/34821a9573ca43e7b06dfad20f5183fd/2d774fd0-be97-4b57-8dae-68aed999da0f/2025pit-1-ins.pdf']],
  },
  NY: {
    income: { ...FED },
    payroll: { k401: false, sec125: false },
    note: 'New York DBL and Paid Family Leave are charged on gross wages (the contract pay rate), before 401(k) and section 125 deductions.',
    sources: [
      ['NYS DTF: 2025 IT-201 Instructions', 'https://www.tax.ny.gov/pdf/2025/inc/it201i_2025.pdf'],
      ['NYS DTF: 2025 IT-225 Instructions (A-101 applies only to NYC public-employer flex plans)', 'https://www.tax.ny.gov/pdf/2025/inc/it225i_2025.pdf'],
      ['NY Paid Family Leave: Updates for 2026 (0.432% of gross wages)', 'https://paidfamilyleave.ny.gov/2026'],
      ['NY Workers\' Compensation Law 201 (subd. 12, definition of wages)', 'https://www.nysenate.gov/legislation/laws/WKC/201'],
    ],
    unverified: ['payroll.sec125'],
  },
  NC: {
    income: { ...FED },
    sources: [['NCDOR: 2025 D-401 Individual Income Tax Instructions', 'https://www.ncdor.gov/2025-d-401-individual-income-tax-instructions/open']],
  },
  ND: {
    income: { ...FED },
    sources: [['ND Office of State Tax Commissioner: 2025 Individual Income Tax Booklet', 'https://www.tax.nd.gov/sites/www/files/documents/forms/individual/2025-iit/2025-individual-income-tax-booklet.pdf']],
  },
  OH: {
    income: { ...FED },
    sources: [['Ohio Dept. of Taxation: 2025 IT 1040 / SD 100 Instructions', 'https://dam.assets.ohio.gov/image/upload/v1767095693/tax.ohio.gov/forms/ohio_individual/individual/2025/it1040-booklet.pdf']],
  },
  OK: {
    income: { ...FED },
    sources: [['Oklahoma Tax Commission: 2025 Form 511 Packet', 'https://oklahoma.gov/content/dam/ok/en/tax/documents/forms/individuals/current/511-Pkt.pdf']],
  },
  OR: {
    income: { ...FED },
    payroll: { k401: false, sec125: true },
    payrollByProgram: {
      'Paid Leave Oregon': { k401: false, sec125: true },
      'Statewide transit tax': { k401: true, sec125: true },
    },
    note: 'Paid Leave Oregon uses UI wages, so 401(k) deferrals stay in its base while section 125 health premiums come out; the 0.1% statewide transit tax uses income-tax withholding wages, so both come out.',
    sources: [
      ['Oregon DOR: 2025 Form OR-40 Instructions', 'https://www.oregon.gov/dor/forms/FormsPubs/form-or-40-inst_101-040-1_2025.pdf'],
      ['Oregon DOR/OED: 2026 Combined Payroll Tax Reports instructions (Paid Leave subject wages)', 'https://www.oregon.gov/dor/forms/FormsPubs/combined-payroll_211-155-2_2026.pdf'],
      ['OAR 471-070-0455 Wages: Cafeteria Plans', 'https://www.law.cornell.edu/regulations/oregon/Or-Admin-Code-SS-471-070-0455'],
      ['Oregon DOR: Statewide Transit Tax (wages as defined in ORS 316.162)', 'https://www.oregon.gov/dor/programs/businesses/Pages/statewide-transit-tax.aspx'],
    ],
    unverified: ['payrollByProgram.Statewide transit tax.k401', 'payrollByProgram.Statewide transit tax.sec125'],
  },
  PA: {
    income: { k401: false, sec125: true, hsa: true },
    payroll: { k401: false, sec125: true },
    note: 'Pennsylvania taxes 401(k) and 403(b) deferrals (but excludes section 125 health premiums and HSA contributions made through a cafeteria plan), and its 0.07% employee UC contribution is also charged before 401(k) deferrals.',
    sources: [
      ['PA DOR: Personal Income Tax Guide - Gross Compensation (cafeteria plans; retirement contributions)', 'https://www.pa.gov/agencies/revenue/forms-and-publications/pa-personal-income-tax-guide/gross-compensation.html'],
      ['61 Pa. Code 113.3 (withholding; section 125 amounts excluded)', 'https://www.law.cornell.edu/regulations/pennsylvania/61-Pa-Code-SS-113-3'],
      ['PA DOR: Letter Ruling PIT-06-005 (HSA contributions through a cafeteria plan excluded)', 'https://www.revenue.pa.gov/TaxLawPoliciesBulletinsNotices/LetterRulings/PIT/Documents/pit-06-005.pdf'],
      ['PA DLI: Unemployment Compensation Law, section 4(x) (wages)', 'https://www.pa.gov/content/dam/copapwp-pagov/en/dli/documents/uc/uc_law.pdf'],
      ['PA DLI: UC employee withholding (total gross wages)', 'https://www.pa.gov/agencies/dli/resources/for-employers-and-educators/how-to-file/uc-tax/employee-withholding.html'],
    ],
    unverified: ['payroll.sec125'],
  },
  RI: {
    income: { ...FED },
    payroll: { k401: true, sec125: true },
    note: 'Rhode Island excludes employee 401(k) and section 125 contributions from TDI wages, so its TDI is charged after both deductions.',
    sources: [
      ['RI Division of Taxation: 2025 RI-1040 Resident Instructions', 'https://tax.ri.gov/sites/g/files/xkgbur541/files/2025-12/2025%201040R%20Instructions%20122025.pdf'],
      ['RI DLT: Frequently Asked Employer Tax Questions (employee 401(k), medical and section 125 contributions excluded from ES and TDI wages)', 'https://dlt.ri.gov/employers/employer-tax-unit/frequently-asked-employer-tax-questions'],
    ],
  },
  SC: {
    income: { ...FED },
    sources: [
      ['SCDOR: 2025 SC1040 Instructions', 'https://dor.sc.gov/sites/dor/files/forms/SC1040Instr_2025.pdf'],
      ['SCDOR: Individual Income Tax (2026 starts from federal AGI)', 'https://dor.sc.gov/iit'],
    ],
  },
  SD: { noIncomeTax: true, income: null, sources: [] },
  TN: { noIncomeTax: true, income: null, sources: [] },
  TX: { noIncomeTax: true, income: null, sources: [] },
  UT: {
    income: { ...FED },
    sources: [['Utah State Tax Commission: 2025 TC-40 Instructions', 'https://files.tax.utah.gov/tax/forms/current/tc-40inst.pdf']],
  },
  VT: {
    income: { ...FED },
    payroll: { k401: true, sec125: true },
    note: 'Vermont\'s child care contribution (employee share up to 0.11%) is charged on wages subject to federal income tax withholding, i.e. after 401(k) and section 125 deductions.',
    sources: [
      ['Vermont Dept. of Taxes: 2025 IN-112 Instructions', 'https://tax.vermont.gov/sites/tax/files/documents/IN-112-Instr-2025.pdf'],
      ['Vermont Dept. of Taxes: Child Care Contribution (wages subject to federal withholding)', 'https://tax.vermont.gov/business/child-care-contribution'],
      ['32 V.S.A. 10551 et seq. (CCC "wages" = 26 U.S.C. 3401 wages)', 'https://legislature.vermont.gov/statutes/fullchapter/32/246'],
    ],
  },
  VA: {
    income: { ...FED },
    sources: [['Virginia Tax: 2025 Form 760 Instructions', 'https://www.tax.virginia.gov/sites/default/files/vatax-pdf/2025-760-instructions.pdf']],
  },
  WA: {
    noIncomeTax: true,
    income: null,
    payroll: { k401: false, sec125: false },
    note: 'Washington Paid Leave and WA Cares premiums are charged on gross wages, before 401(k) and section 125 deductions.',
    sources: [
      ['WA ESD: Employer Wage Reporting and Premiums Toolkit v25.1 (June 2026), Gross wages', 'https://paidleave.wa.gov/app/uploads/2021/12/Employer-Wage-Reporting-and-Premiums-Toolkit-v25.1-2026.06.26.pdf'],
      ['RCW 50A.05.010 (wages = remuneration paid)', 'https://app.leg.wa.gov/RCW/default.aspx?cite=50A.05.010'],
    ],
  },
  WV: {
    income: { ...FED },
    sources: [['WV Tax Division: 2025 IT-140 Forms and Instructions', 'https://tax.wv.gov/Documents/PIT/2025/it140.PersonalIncomeTaxFormsAndInstructions.2025.pdf']],
  },
  WI: {
    income: { ...FED },
    sources: [['Wisconsin DOR: 2025 Schedule I Instructions (federal HSA provisions apply)', 'https://www.revenue.wi.gov/TaxForms2025/2025-ScheduleI-Inst.pdf']],
  },
  WY: { noIncomeTax: true, income: null, sources: [] },
};

export default pretax;
