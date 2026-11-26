/**
 * CandlestickChart — Professional OHLC / Candlestick chart component.
 *
 * IMPORTANT DATA INTEGRITY REQUIREMENT:
 * This component only renders genuine OHLC candlesticks when the backend
 * provides authentic open/high/low/close data points.
 *
 * Annual BRREG statutory revenue/profit filings do NOT provide OHLC values.
 * When no genuine OHLC dataset exists, this component renders a clear
 * explanatory state rather than fabricating data.
 *
 * To use this with real OHLC data in the future, the backend must provide:
 *   { date, open, high, low, close, volume? }
 * per candle — sourced from a genuine stock/trading data feed.
 */
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { CandlestickChart as CandlestickIcon, Info, ExternalLink, ShieldCheck } from "lucide-react";

const OHLC_EXPLANATION = {
  title: "Trading OHLC Data Unavailable",
  body: [
    "Candlestick charts require genuine Open / High / Low / Close price data from a real-time or historical trading feed.",
    "The verified annual accounts from Brønnøysundregistrene (BRREG) are statutory financial filings — they report annual revenue, operating profit, and balance-sheet figures, not intraday or period-based market prices.",
    "Annual fiscal data provides one verified figure per reporting year. Fabricating OHLC candles from these annual observations would misrepresent the data.",
  ],
  resolution:
    "Candlestick rendering will be enabled automatically if a genuine OHLC data source (e.g. Oslo Børs market feed, Bloomberg, or Refinitiv) is integrated for this organization.",
};

/**
 * Genuine OHLC candlestick renderer using D3.
 * Only called when ohlcData is a non-empty validated array of OHLC points.
 */
function OhlcCanvas({ ohlcData, width, height }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!ohlcData || ohlcData.length === 0 || !svgRef.current) return;

    const margin = { top: 20, right: 24, bottom: 32, left: 60 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    if (innerW <= 0 || innerH <= 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    // X: time scale
    const dates = ohlcData.map((d) => new Date(d.date));
    const xScale = d3
      .scaleBand()
      .domain(d3.range(ohlcData.length))
      .range([0, innerW])
      .padding(0.25);

    // Y: price scale — natural OHLC range with clean padding
    const allVals = ohlcData.flatMap((d) => [d.high, d.low]);
    const minV = d3.min(allVals);
    const maxV = d3.max(allVals);
    const pad = (maxV - minV) * 0.08 || 1;
    const yScale = d3.scaleLinear().domain([minV - pad, maxV + pad]).range([innerH, 0]);

    // Grid lines
    const yTicks = yScale.ticks(5);
    yTicks.forEach((tick) => {
      g.append("line")
        .attr("x1", 0)
        .attr("x2", innerW)
        .attr("y1", yScale(tick))
        .attr("y2", yScale(tick))
        .attr("stroke", "rgba(226,232,240,0.7)")
        .attr("stroke-dasharray", "3,3")
        .attr("stroke-width", 1);
    });

    // Candles
    ohlcData.forEach((d, i) => {
      const isUp = d.close >= d.open;
      const color = isUp ? "#16A34A" : "#DC2626";
      const x = xScale(i);
      const candleW = xScale.bandwidth();
      const midX = x + candleW / 2;

      // Wick (high-low line)
      g.append("line")
        .attr("x1", midX)
        .attr("x2", midX)
        .attr("y1", yScale(d.high))
        .attr("y2", yScale(d.low))
        .attr("stroke", color)
        .attr("stroke-width", 1.5);

      // Candle body (open-close rect)
      const bodyTop = yScale(Math.max(d.open, d.close));
      const bodyBot = yScale(Math.min(d.open, d.close));
      const bodyH = Math.max(bodyBot - bodyTop, 1);

      g.append("rect")
        .attr("x", x)
        .attr("y", bodyTop)
        .attr("width", candleW)
        .attr("height", bodyH)
        .attr("fill", isUp ? "#16A34A" : "#DC2626")
        .attr("rx", 1);
    });

    // X axis — date labels
    const xAxisG = g.append("g").attr("transform", `translate(0,${innerH})`);
    // Show at most 8 evenly-spaced date labels
    const step = Math.max(1, Math.ceil(ohlcData.length / 8));
    ohlcData.forEach((d, i) => {
      if (i % step !== 0 && i !== ohlcData.length - 1) return;
      const dateStr = new Date(d.date).toLocaleDateString("no-NO", {
        month: "short",
        year: "2-digit",
      });
      xAxisG
        .append("text")
        .attr("x", xScale(i) + xScale.bandwidth() / 2)
        .attr("y", 20)
        .attr("text-anchor", "middle")
        .attr("fill", "#8F9CAE")
        .attr("font-size", "10px")
        .attr("font-family", "var(--font-mono, monospace)")
        .text(dateStr);
    });

    // Y axis
    const yAxis = d3
      .axisLeft(yScale)
      .ticks(5)
      .tickFormat((v) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : `${v}`));
    const yAxisG = g.append("g").call(yAxis);
    yAxisG.select(".domain").remove();
    yAxisG.selectAll(".tick line").remove();
    yAxisG
      .selectAll(".tick text")
      .attr("fill", "#8F9CAE")
      .attr("font-size", "10px")
      .attr("font-family", "var(--font-mono, monospace)");
  }, [ohlcData, width, height]);

  return (
    <svg
      ref={svgRef}
      width="100%"
      height={height}
      style={{ overflow: "visible", display: "block" }}
    />
  );
}

/**
 * CandlestickChart — The main exported component.
 *
 * Props:
 *   ohlcData: array of { date, open, high, low, close } — genuine OHLC only.
 *             Pass null/undefined/[] to show the explanatory unavailable state.
 *   orgNumber: string
 *   companyName: string
 *   currency: string
 */
export default function CandlestickChart({
  ohlcData = null,
  orgNumber,
  companyName,
  currency = "NOK",
}) {
  const wrapperRef = useRef(null);
  const [dimensions, setDimensions] = useState({ width: 500, height: 240 });

  useEffect(() => {
    if (!wrapperRef.current) return;
    const obs = new ResizeObserver(([entry]) => {
      const w = entry.contentRect.width;
      setDimensions({ width: w || 500, height: 240 });
    });
    obs.observe(wrapperRef.current);
    return () => obs.disconnect();
  }, []);

  const hasOhlc =
    Array.isArray(ohlcData) &&
    ohlcData.length > 0 &&
    ohlcData.every(
      (d) =>
        d.open != null &&
        d.high != null &&
        d.low != null &&
        d.close != null &&
        d.date != null
    );

  return (
    <div className="candlestick-chart-wrap" ref={wrapperRef}>
      {hasOhlc ? (
        <>
          <OhlcCanvas ohlcData={ohlcData} width={dimensions.width} height={dimensions.height} />
          <div className="candlestick-legend-row">
            <span className="candlestick-legend-item up">
              <span className="candlestick-legend-swatch up" />
              Upward (Close &gt; Open)
            </span>
            <span className="candlestick-legend-item down">
              <span className="candlestick-legend-swatch down" />
              Downward (Close &lt; Open)
            </span>
            <span className="candlestick-legend-currency">{currency}</span>
          </div>
        </>
      ) : (
        <div className="candlestick-unavailable-state">
          <div className="candlestick-unavail-icon-wrap">
            <CandlestickIcon size={28} className="candlestick-unavail-icon" strokeWidth={1.5} />
          </div>
          <div className="candlestick-unavail-content">
            <div className="candlestick-unavail-title">
              <Info size={13} className="candlestick-info-icon" aria-hidden="true" />
              {OHLC_EXPLANATION.title}
            </div>
            {OHLC_EXPLANATION.body.map((para, i) => (
              <p key={i} className="candlestick-unavail-para">
                {para}
              </p>
            ))}
            <p className="candlestick-unavail-resolution">
              <ShieldCheck size={11} className="text-accent-emerald" aria-hidden="true" />
              {OHLC_EXPLANATION.resolution}
            </p>
            <div className="candlestick-unavail-use-line">
              <span>Use the</span>
              <strong>Line Chart</strong>
              <span>tab to visualize verified annual revenue and profit history from Regnskapsregisteret.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
