/*
 * The references behind the vignettes' teaching points. Each entry was read on
 * the date given; the vignettes cite them by id. A guideline can change after
 * that date, which is one reason every figure is marked [VERIFY].
 */

export interface ReasoningSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
  /** What the publisher shows as its version or last update, when it shows one. */
  version?: string;
  accessed: string;
}

const ACCESSED = "2026-12-26";

const SOURCE_LIST = [
  {
    id: "msd-acs",
    title: "Overview of Acute Coronary Syndromes (ACS)",
    publisher: "MSD Manual Professional Edition",
    url: "https://www.msdmanuals.com/professional/cardiovascular-disorders/coronary-artery-disease/overview-of-acute-coronary-syndromes-acs",
    version: "Last updated Aug 2026",
  },
  {
    id: "statpearls-aortic-dissection",
    title: "Aortic Dissection",
    publisher: "StatPearls (NCBI Bookshelf NBK441963)",
    url: "https://www.ncbi.nlm.nih.gov/books/NBK441963/",
    version: "Last update 6 Oct 2024",
  },
  {
    id: "nice-ng128",
    title:
      "Stroke and transient ischaemic attack in over 16s: diagnosis and initial management (NG128)",
    publisher: "NICE",
    url: "https://www.nice.org.uk/guidance/ng128/chapter/Recommendations",
  },
  {
    id: "nice-ng228",
    title:
      "Subarachnoid haemorrhage caused by a ruptured aneurysm: diagnosis and management (NG228)",
    publisher: "NICE",
    url: "https://www.nice.org.uk/guidance/ng228/chapter/recommendations",
  },
  {
    id: "nice-cg141",
    title: "Acute upper gastrointestinal bleeding in over 16s: management (CG141)",
    publisher: "NICE",
    url: "https://www.nice.org.uk/guidance/cg141/chapter/1-Guidance",
  },
  {
    id: "msd-cholangitis",
    title: "Choledocholithiasis and Cholangitis",
    publisher: "MSD Manual Professional Edition",
    url: "https://www.msdmanuals.com/professional/hepatic-and-biliary-disorders/gallbladder-and-bile-duct-disorders/choledocholithiasis-and-cholangitis",
    version: "Full review Oct 2025",
  },
  {
    id: "mdcalc-tg18",
    title: "Tokyo Guidelines for Acute Cholangitis 2018",
    publisher: "MDCalc",
    url: "https://www.mdcalc.com/tokyo-guidelines-acute-cholangitis-2018",
  },
  {
    id: "nice-ng158",
    title:
      "Venous thromboembolic diseases: diagnosis, management and thrombophilia testing (NG158)",
    publisher: "NICE",
    url: "https://www.nice.org.uk/guidance/ng158/chapter/recommendations",
  },
  {
    id: "msd-tension-pneumothorax",
    title: "Tension Pneumothorax",
    publisher: "MSD Manual Professional Edition",
    url: "https://www.msdmanuals.com/professional/injuries-poisoning/thoracic-trauma/tension-pneumothorax",
    version: "Last updated Oct 2026",
  },
  {
    id: "ukka-hyperkalaemia",
    title: "Clinical Practice Guideline: Management of Hyperkalaemia in Adults",
    publisher: "UK Kidney Association",
    url: "https://www.ukkidney.org/sites/default/files/documents/FINAL%20VERSION%20-%20UKKA%20CLINICAL%20PRACTICE%20GUIDELINE%20-%20MANAGEMENT%20OF%20HYPERKALAEMIA%20IN%20ADULTS%20-%20UPDATED%20JULY%202026_0.pdf",
    version: "Updated July 2026",
  },
  {
    id: "msd-rpgn",
    title: "Rapidly Progressive Glomerulonephritis (RPGN)",
    publisher: "MSD Manual Professional Edition",
    url: "https://www.msdmanuals.com/professional/nephrology/glomerular-disorders/rapidly-progressive-glomerulonephritis-rpgn",
    version: "Full review Apr 2025",
  },
  {
    id: "nice-ng126",
    title: "Ectopic pregnancy and miscarriage: diagnosis and initial management (NG126)",
    publisher: "NICE",
    url: "https://www.nice.org.uk/guidance/ng126/chapter/Recommendations",
  },
  {
    id: "msd-mesenteric-ischemia",
    title: "Acute Mesenteric Ischemia",
    publisher: "MSD Manual Professional Edition",
    url: "https://www.msdmanuals.com/professional/gastrointestinal-disorders/acute-abdomen-and-surgical-gastroenterology/acute-mesenteric-ischemia",
    version: "Full review Jul 2024",
  },
  {
    id: "wses-mesenteric-ischemia",
    title:
      "Bala M, Kashuk J, Moore EE, et al. Acute mesenteric ischemia: guidelines of the World Society of Emergency Surgery. World J Emerg Surg. 2017;12:38",
    publisher: "PubMed 28794797",
    url: "https://pubmed.ncbi.nlm.nih.gov/28794797/",
  },
] as const satisfies readonly Omit<ReasoningSource, "accessed">[];

export type SourceId = (typeof SOURCE_LIST)[number]["id"];

export const REASONING_SOURCES: Readonly<Record<SourceId, ReasoningSource>> = Object.fromEntries(
  SOURCE_LIST.map((source) => [source.id, { ...source, accessed: ACCESSED }]),
) as Record<SourceId, ReasoningSource>;
