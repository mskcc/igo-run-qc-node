/**
 * The 10x columns of a project's QC table: which ngs-stats Cell Ranger types a project's
 * recipes need, the columns those types show, and each row's values from ngs-stats'
 * getCellRangerSample rows.
 *
 *   count     GEX (cellranger count)                  outs/metrics_summary.csv
 *   vdj       TCR, BCR (cellranger vdj)               outs/metrics_summary.csv
 *   multiome  Multiome (cellranger-arc)               outs/summary.csv
 *   visium    Visium, Visium HD (spaceranger count)   outs/metrics_summary.csv
 */
import * as Constants from './constants';

// The GEX columns, as the table has always shown them. TCR/BCR rows show the same columns:
// a vdj row has the cells and mean reads, and leaves the GEX-only ones blank.
const COUNT_COLUMNS = [
  ['Estimated # of Cells', Constants.EST_NUMBER_OF_CELLS],
  ['Mean Reads Per Cell', Constants.MEAN_READS_PER_CELL],
  ['Fraction Reads in Cells', Constants.FRACTION_READS_IN_CELLS],
  ['Median Genes Per Cell', Constants.MEDIAN_GENES_PER_CELL],
  ['Median UMI Counts Per Cell', Constants.MEDIAN_UMI_COUNTS_PER_CELL],
  ['# of Reads', Constants.NUMBER_OF_READS],
  ['Q30 Bases in Barcode', Constants.Q30_BARCODE],
  ['Q30 Bases in Sample Index', Constants.Q30_SAMPLE_INDEX],
  ['Q30 Bases in UMI', Constants.Q30_UMI],
  ['Q30 Bases in RNA Read', Constants.Q30_RNA_READ],
  ['Reads Mapped Antisense to Gene', Constants.READS_MAPPED_ANTISENSE],
  ['Reads Mapped Confidently to Genome', Constants.READS_MAPPED_CONFIDENTLY],
  ['Reads Mapped to Exonic Regions', Constants.READS_MAPPED_TO_EXONIC_REGIONS],
  ['Reads Mapped to Genome', Constants.READS_MAPPED_TO_GENOME],
  ['Reads Mapped to Intergenic Regions', Constants.READS_MAPPED_TO_INTERGENIC_REGIONS],
  ['Reads Mapped to Intronic Regions', Constants.READS_MAPPED_TO_INTRONIC_REGIONS],
  ['Reads Mapped to Transcriptome', Constants.READS_MAPPED_TO_TRANSCRIPTOME],
  ['Sequencing Saturation', Constants.SEQUENCING_SATURATION],
  ['Total Genes Detected', Constants.TOTAL_GENES_DETECTED],
  ['Valid Barcodes', Constants.VALID_BARCODES]
];

/**
 * [header, ngs-stats field] per type, in the order the columns are shown. The field may be a
 * list: the column shows the first of them the record has.
 */
export const TEN_X_COLUMNS = {
  count: COUNT_COLUMNS,
  vdj: COUNT_COLUMNS,
  multiome: [
    ['Estimated # of Cells', 'EstimatedNumberOfCells'],
    ['GEX Mean Raw Reads Per Cell', 'GEXMeanRawReadsPerCell'],
    ['ATAC Median Fragments Per Cell', 'ATACMedianHighQualityFragmentsPerCell']
  ],
  // One set for Visium and Visium HD. Standard Visium measures 55 µm spots; HD has no spots and
  // reports 2/8/16 µm squares and bins instead, so its 8 µm bins fill the spot columns. The
  // per-area and gene numbers both report. Only HD segments cells, so those stay blank for Visium.
  visium: [
    ['Spots / 8 µm Bins Under Tissue', ['NumberOfSpotsUnderTissue', 'NumberOfBinsUnderTissue8Um']],
    ['Mean Reads Under Tissue per Spot / Bin', ['MeanReadsUnderTissuePerSpot', 'MeanReadsUnderTissuePerBin8Um']],
    ['Reads per sq mm of Tissue', 'ReadsPerSqMmOfTissue'],
    ['UMIs per sq mm of Tissue', 'UMIsPerSqMmOfTissue'],
    ['Genes Detected', 'GenesDetected'],
    ['Cells', 'NumberOfCells'],
    ['Mean Reads Per Cell', 'MeanReadsPerCell']
  ]
};

/** A record's value for a column's field (or the first of its fields it has), else null. */
const valueOf = (record, field) => {
  for (const f of Array.isArray(field) ? field : [field]) {
    const v = record[f];
    if (v !== null && v !== undefined) return v;
  }
  return null;
};

const TYPE_ORDER = ['count', 'vdj', 'multiome', 'visium'];

/** The ngs-stats type one IGO recipe's samples are in, or null: 'SC_Chromium-Multiome-GEX' -> 'multiome'. */
export const cellRangerType = recipe => {
  const r = recipe || '';
  // Before GEX: 'SC_Chromium-Multiome-GEX' is a Multiome library, not a count one.
  if (r.includes(Constants.CELL_RANGER_APPLICATION_MULTI) || r.includes('ARC')) return 'multiome';
  if (r.includes(Constants.CELL_RANGER_APPLICATION_VISIUM)) return 'visium';
  if (r.includes(Constants.CELL_RANGER_APPLICATION_COUNT)) return 'count';
  if (r.includes(Constants.CELL_RANGER_APPLICATION_VDJ)) return 'vdj';   // SC_Chromium-TCR, -BCR
  return null;
};

/** Every ngs-stats type a project needs, from its recipes ('A,B' or a list), in TYPE_ORDER. */
export const cellRangerTypes = recipes => {
  const list = Array.isArray(recipes) ? recipes : (recipes || '').split(',');
  const found = new Set(list.map(r => cellRangerType(r.trim())).filter(Boolean));
  return TYPE_ORDER.filter(t => found.has(t));
};

/** The 10x headers for those types: each type's columns, a header shown once. */
export const tenXHeaders = types => {
  const headers = [];
  types.forEach(type => (TEN_X_COLUMNS[type] || []).forEach(([header]) => {
    if (!headers.includes(header)) headers.push(header);
  }));
  return headers;
};

/**
 * The table's rows with the 10x values appended, in tenXHeaders(types)' order.
 *
 * rows:          the table's rows; the IGO ID is the second cell (orderSampleQcData).
 * recordsByType: { type: [ngs-stats getCellRangerSample rows] }. A record's id is its
 *                sample folder's name, Sample_<name>_IGO_<igoId>, so it ends with the IGO ID.
 *
 * A row takes the first type's record whose id ends with _<igoId> (or is the IGO ID); a
 * header that type does not have, or a row with no record, is blank.
 */
export const addTenXColumns = (rows, recordsByType, types) => {
  const headers = tenXHeaders(types);
  return rows.map(row => {
    const igoId = String(row[1] || '');
    let type = null;
    let record = null;
    for (const t of types) {
      record = (recordsByType[t] || []).find(r => r && r.id && (r.id === igoId || r.id.endsWith(`_${igoId}`)));
      if (record) {
        type = t;
        break;
      }
    }
    const fields = new Map(type ? TEN_X_COLUMNS[type] : []);
    const values = headers.map(h => (record && fields.has(h) ? valueOf(record, fields.get(h)) : null));
    return [...row, ...values];
  });
};
