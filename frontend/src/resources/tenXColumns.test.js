import { cellRangerType, cellRangerTypes, tenXHeaders, addTenXColumns, TEN_X_COLUMNS } from './tenXColumns';
import { mapCellRangerRecipe } from '../services/ngs-stats-service';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../config.js', () => ({}), { virtual: true });

describe('the ngs-stats type of a recipe', () => {
  it('maps each 10x recipe the pipeline runs', () => {
    expect(cellRangerType('SC_Chromium-GEX-3')).toBe('count');
    expect(cellRangerType('SC_Chromium-GEX-5')).toBe('count');
    expect(cellRangerType('SC_Chromium-TCR')).toBe('vdj');
    expect(cellRangerType('SC_Chromium-BCR')).toBe('vdj');
    expect(cellRangerType('SC_Chromium-Multiome')).toBe('multiome');
    expect(cellRangerType('ST_Visium')).toBe('visium');
    expect(cellRangerType('ST_Visium-HD')).toBe('visium');
  });

  it('reads Multiome-GEX as Multiome, not as a GEX count library', () => {
    expect(cellRangerType('SC_Chromium-Multiome-GEX')).toBe('multiome');
    expect(cellRangerType('SC_Chromium-Multiome-ATAC')).toBe('multiome');
    expect(mapCellRangerRecipe('SC_Chromium-Multiome-ATAC,SC_Chromium-Multiome-GEX')).toBe('multiome');
  });

  it('has none for libraries ngs-stats keeps nothing for', () => {
    expect(cellRangerType('SC_Chromium-FB-5')).toBeNull();
    expect(cellRangerType('SC_Chromium-OCM')).toBeNull();
    expect(cellRangerType('WholeExome')).toBeNull();
    expect(cellRangerType(undefined)).toBeNull();
    expect(cellRangerTypes('SC_Chromium-FB-5')).toEqual([]);
    expect(mapCellRangerRecipe('SC_Chromium-FB-5')).toBeNull();
  });

  it('lists every type a project needs, once each, in a fixed order', () => {
    expect(cellRangerTypes('SC_Chromium-TCR,SC_Chromium-GEX-5,SC_Chromium-BCR')).toEqual(['count', 'vdj']);
    expect(cellRangerTypes('SC_Chromium-Multiome-ATAC,SC_Chromium-Multiome-GEX')).toEqual(['multiome']);
    expect(cellRangerTypes(['ST_Visium-HD', 'ST_Visium'])).toEqual(['visium']);
  });
});

describe('the 10x columns', () => {
  it('are unchanged for GEX, and for TCR/BCR alongside it', () => {
    const gex = tenXHeaders(['count']);
    expect(gex).toHaveLength(20);
    expect(gex.slice(0, 2)).toEqual(['Estimated # of Cells', 'Mean Reads Per Cell']);
    expect(tenXHeaders(['count', 'vdj'])).toEqual(gex);
    expect(tenXHeaders(['vdj'])).toEqual(gex);
  });

  it('show cells and reads per cell for Multiome, GEX and ATAC', () => {
    expect(tenXHeaders(['multiome'])).toEqual(
      ['Estimated # of Cells', 'GEX Mean Raw Reads Per Cell', 'ATAC Median Fragments Per Cell']);
  });

  it('are one set for Visium and Visium HD', () => {
    expect(tenXHeaders(['visium'])).toEqual(
      ['Spots / 8 µm Bins Under Tissue', 'Mean Reads Under Tissue per Spot / Bin', 'Reads per sq mm of Tissue',
       'UMIs per sq mm of Tissue', 'Genes Detected', 'Cells', 'Mean Reads Per Cell']);
  });

  it('show a header two types share once', () => {
    const h = tenXHeaders(['count', 'multiome']);
    expect(h.filter(x => x === 'Estimated # of Cells')).toHaveLength(1);
    expect(h.slice(-2)).toEqual(['GEX Mean Raw Reads Per Cell', 'ATAC Median Fragments Per Cell']);
    Object.values(TEN_X_COLUMNS).forEach(cols => expect(new Set(cols.map(c => c[0])).size).toBe(cols.length));
  });
});

describe('the 10x values of each row', () => {
  // Rows as orderSampleQcData lays them out: QC status, then the IGO ID.
  const row = igoId => ['Passed', igoId, 'name'];

  it('fill Multiome rows from ngs-stats (dev rows for project 18995)', () => {
    const records = {
      multiome: [
        { id: 'Sample_Rectal_82_C2_control_IGO_18995_2', EstimatedNumberOfCells: 24772,
          GEXMeanRawReadsPerCell: 7357.292, ATACMedianHighQualityFragmentsPerCell: 1930 },
        { id: 'Sample_Rectal_82_C2_treated_IGO_18995_1', EstimatedNumberOfCells: 23519,
          GEXMeanRawReadsPerCell: 5734.9414, ATACMedianHighQualityFragmentsPerCell: 21025 }
      ]
    };
    expect(addTenXColumns([row('18995_1'), row('18995_2')], records, ['multiome'])).toEqual([
      [...row('18995_1'), 23519, 5734.9414, 21025],
      [...row('18995_2'), 24772, 7357.292, 1930]
    ]);
  });

  it('fill the same Visium columns for standard (spots) and HD (8 µm bins, plus cells)', () => {
    // Values from ngs-stats' spaceranger fixtures (a standard and an HD metrics_summary.csv).
    const records = {
      visium: [
        { id: 'Sample_Xenium_4_IGO_17610_4', NumberOfSpotsUnderTissue: 4944, MeanReadsUnderTissuePerSpot: 68925.50768608414,
          NumberOfBinsUnderTissue8Um: null, MeanReadsUnderTissuePerBin8Um: null, ReadsPerSqMmOfTissue: 7959065.552665604,
          UMIsPerSqMmOfTissue: 3211118.3826991636, GenesDetected: 18103, NumberOfCells: null, MeanReadsPerCell: null },
        { id: 'Sample_PTEN_2_Pre_IGO_19125_11', NumberOfSpotsUnderTissue: null, MeanReadsUnderTissuePerSpot: null,
          NumberOfBinsUnderTissue8Um: 86848, MeanReadsUnderTissuePerBin8Um: 1407.6207627118645,
          ReadsPerSqMmOfTissue: 18108996.2851764, UMIsPerSqMmOfTissue: 696616.3224829506, GenesDetected: 16957,
          NumberOfCells: 15049, MeanReadsPerCell: 5498.1 }
      ]
    };
    expect(addTenXColumns([row('17610_4'), row('19125_11')], records, ['visium'])).toEqual([
      [...row('17610_4'), 4944, 68925.50768608414, 7959065.552665604, 3211118.3826991636, 18103, null, null],
      [...row('19125_11'), 86848, 1407.6207627118645, 18108996.2851764, 696616.3224829506, 16957, 15049, 5498.1]
    ]);
  });

  it('take a spot count of 0 as a value, not as missing', () => {
    const records = { visium: [{ id: 'S_IGO_1_1', NumberOfSpotsUnderTissue: 0, NumberOfBinsUnderTissue8Um: 5 }] };
    expect(addTenXColumns([row('1_1')], records, ['visium'])[0][3]).toBe(0);
  });

  it('take a GEX row and a TCR row each from its own type', () => {
    const records = {
      count: [{ id: 'Sample_A_IGO_17324_EW_1', EstimatedNumberOfCells: 40175, MeanReadsPerCell: 18335 }],
      vdj: [{ id: 'Sample_A_TCR_IGO_16932_FX_1', EstimatedNumberOfCells: 3100, MeanReadsPerCell: 9000 }]
    };
    const [gex, tcr] = addTenXColumns([row('17324_EW_1'), row('16932_FX_1')], records, ['count', 'vdj']);
    expect(gex.slice(3, 5)).toEqual([40175, 18335]);
    expect(tcr.slice(3, 5)).toEqual([3100, 9000]);
    expect(gex).toHaveLength(3 + 20);
  });

  it('do not match an IGO ID that only ends the same digits', () => {
    const records = { visium: [{ id: 'Sample_X_IGO_19125_11', NumberOfSpotsUnderTissue: 1 }] };
    expect(addTenXColumns([row('19125_1'), row('9125_11')], records, ['visium'])).toEqual([
      [...row('19125_1'), ...Array(7).fill(null)],
      [...row('9125_11'), ...Array(7).fill(null)]
    ]);
  });

  it('leave rows blank when ngs-stats has nothing, without failing', () => {
    expect(addTenXColumns([row('1_1')], { multiome: [] }, ['multiome'])).toEqual([[...row('1_1'), null, null, null]]);
    expect(addTenXColumns([row('1_1')], {}, ['multiome'])).toEqual([[...row('1_1'), null, null, null]]);
  });

  it('do not change the rows they are given', () => {
    const rows = [row('18995_2')];
    addTenXColumns(rows, { multiome: [{ id: 'S_IGO_18995_2', EstimatedNumberOfCells: 1 }] }, ['multiome']);
    expect(rows).toEqual([row('18995_2')]);
  });
});
