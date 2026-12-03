/**
 * One chart skin for every ECharts chart in the explorer (qbit.org redesign).
 *
 * Chart chrome (grid, axes, labels, tooltips, legends, the dataZoom slider)
 * uses `var()` references, not copies: every chart renders to SVG, which
 * resolves them from the loaded theme stylesheet at paint time, and the
 * download helper in graphs.utils resolves them when a chart is exported. So
 * the default, contrast and softsimon themes keep their own chart colours.
 *
 * Series colours are data colours and stay literal: they come from the qbit.org
 * chart palette (green for the primary series, orange for merge-mined/AuxPoW
 * or Bitcoin series, slate and amber for neutral/comparison series).
 *
 * The chrome is registered once as the `qbit-chart` ECharts theme (see
 * graphs/echarts.ts); a chart opts in with `theme="qbit-chart"` on its
 * `echarts` element and then only sets what is specific to it.
 */

export const CHART_THEME = 'qbit-chart';

/**
 * Geist Mono stack, as `--font-mono`; literal so ECharts can measure labels
 * with it. Single quotes only: the SVG renderer writes it into a
 * double-quoted `style` attribute without escaping, and a double quote here
 * makes a saved chart malformed XML.
 */
export const CHART_FONT = `'Geist Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace`;

/** Chrome colours, resolved from the theme at paint time. */
export const chartVars = {
  grid: 'var(--chart-grid)',
  axis: 'var(--chart-axis)',
  ref: 'var(--chart-ref)',
  text: 'var(--soft)',
  muted: 'var(--muted)',
  ink: 'var(--ink)',
  line: 'var(--line)',
  panel: 'var(--panel)',
  paper: 'var(--paper)',
  accent: 'var(--accent)',
  tooltipBg: 'color-mix(in srgb, var(--panel) 95%, transparent)',
} as const;

/** qbit.org series palette (data colours). */
export const seriesColors = {
  green: '#1ab553',
  greenLine: '#2fc368',
  orange: '#f7931a',
  orangeLine: '#f7a23f',
  slate: '#94a3b8',
  slateLine: '#8796ab',
  amber: '#c9821a',
  pink: '#e3608f',
  coral: '#ff7a6b',
} as const;

/** Area fill opacity under a single line, and for stacked areas. */
export const AREA_OPACITY = 0.12;
export const STACKED_AREA_OPACITY = 0.82;

const axis = {
  axisLine: { lineStyle: { color: chartVars.axis } },
  axisTick: { lineStyle: { color: chartVars.axis } },
  axisLabel: { color: chartVars.text, fontFamily: CHART_FONT, fontSize: 11 },
  splitLine: { lineStyle: { color: chartVars.grid, type: 'solid', opacity: 1 } },
  nameTextStyle: { color: chartVars.text, fontFamily: CHART_FONT, fontSize: 11 },
};

/** The tooltip card: 1px line border, panel at 95%, square, mono, no shadow. */
export const chartTooltip = {
  // keep the card inside the chart, so it is not cut off on narrow screens
  confine: true,
  backgroundColor: chartVars.tooltipBg,
  borderColor: chartVars.line,
  borderWidth: 1,
  borderRadius: 0,
  padding: [8, 10],
  shadowBlur: 0,
  shadowColor: 'transparent',
  extraCssText: 'box-shadow: none; border-radius: 0; font-variant-numeric: tabular-nums;',
  textStyle: { color: chartVars.ink, fontFamily: CHART_FONT, fontSize: 12, lineHeight: 18 },
  axisPointer: {
    lineStyle: { color: chartVars.ref, type: 'dashed', width: 1 },
    crossStyle: { color: chartVars.ref },
    shadowStyle: { color: chartVars.grid },
    label: { backgroundColor: chartVars.line, color: chartVars.ink, fontFamily: CHART_FONT, fontSize: 11, borderRadius: 0 },
  },
};

/** Registered as the `qbit-chart` ECharts theme. */
export const qbitChartTheme = {
  color: [
    seriesColors.green, seriesColors.orange, seriesColors.slate, seriesColors.amber,
    seriesColors.greenLine, seriesColors.orangeLine, seriesColors.slateLine,
  ],
  backgroundColor: 'transparent',
  textStyle: { fontFamily: CHART_FONT },
  title: {
    textStyle: { color: chartVars.muted, fontFamily: CHART_FONT, fontSize: 12, fontWeight: 500 },
    subtextStyle: { color: chartVars.text, fontFamily: CHART_FONT, fontSize: 11 },
  },
  legend: {
    icon: 'rect',
    itemWidth: 9,
    itemHeight: 9,
    itemGap: 16,
    // hidden series: dimmed but still readable
    inactiveColor: chartVars.ref,
    textStyle: { color: chartVars.muted, fontFamily: CHART_FONT, fontSize: 11 },
    pageTextStyle: { color: chartVars.text, fontFamily: CHART_FONT },
    pageIconColor: chartVars.muted,
    pageIconInactiveColor: chartVars.line,
  },
  tooltip: chartTooltip,
  axisPointer: {
    lineStyle: { color: chartVars.ref },
    label: { backgroundColor: chartVars.line, color: chartVars.ink, fontFamily: CHART_FONT, borderRadius: 0 },
  },
  timeAxis: axis,
  valueAxis: axis,
  logAxis: axis,
  categoryAxis: axis,
  dataZoom: {
    backgroundColor: 'transparent',
    borderColor: chartVars.line,
    fillerColor: 'color-mix(in srgb, var(--accent) 10%, transparent)',
    dataBackground: {
      lineStyle: { color: chartVars.axis, width: 1 },
      areaStyle: { color: chartVars.grid, opacity: 1 },
    },
    selectedDataBackground: {
      lineStyle: { color: chartVars.ref, opacity: 1 },
      areaStyle: { opacity: 0 },
    },
    handleStyle: { color: chartVars.panel, borderColor: chartVars.ref },
    moveHandleStyle: { color: chartVars.line, opacity: 1 },
    emphasis: {
      // name the fill: ECharts lightens a hovered fill itself otherwise, and
      // it cannot parse var(), so the handle would lose its fill
      handleStyle: { color: chartVars.panel, borderColor: chartVars.accent },
      moveHandleStyle: { color: chartVars.ref },
    },
    textStyle: { color: chartVars.text, fontFamily: CHART_FONT, fontSize: 11 },
    brushStyle: { color: 'color-mix(in srgb, var(--accent) 16%, transparent)' },
  },
  markLine: {
    lineStyle: { color: chartVars.ref },
    label: { color: chartVars.muted, fontFamily: CHART_FONT },
  },
};
