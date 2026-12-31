// The dashboard's billing card: pick the dates, see money by Cash / UPI / Card.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { Clock, DollarSign, FileText, TrendingUp } from "lucide-react";
import { MetricCard, StatusBadge } from "./hims";
import { CHART_COLORS, HxDonut, HxSeries } from "./Charts";
import "./BillingSummary.css";

const BaseUrl = import.meta.env.VITE_API_URL;
const rupees = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const iso = (d) => d.toLocaleDateString("en-CA"); // yyyy-mm-dd in local time
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };

const PRESETS = [["Today", 0], ["7 days", 6], ["30 days", 29], ["All time", null]];
// cash, UPI and card always show, even at zero; anything else only when money came in that way
const MODES = { cash: "Cash", upi: "UPI", card: "Card", netbanking: "Net banking", bank_transfer: "Bank transfer", cheque: "Cheque", insurance: "Insurance", credit: "Credit", refund: "Refunds", other: "Other" };
const COLOR = { cash: CHART_COLORS[0], upi: CHART_COLORS[1], card: CHART_COLORS[2] };

export default function BillingSummary({ hospitalId, refresh }) {
  const [range, setRange] = useState({ preset: "All time", from: "", to: "" });
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    axios
      .get(`${BaseUrl}/new-billing/invoice-statistics`, { params: { hospital_id: hospitalId, start_date: range.from || undefined, end_date: range.to || undefined } })
      .then((r) => live && setData(r.data.data))
      .catch(() => live && (setData(null), setFailed(true)));
    return () => { live = false; };
  }, [hospitalId, range.from, range.to, refresh]);

  const pick = (preset, days) => setRange({ preset, from: days === null ? "" : daysAgo(days), to: days === null ? "" : iso(new Date()) });
  const custom = (key) => (e) => setRange((r) => ({ ...r, preset: "", [key]: e.target.value }));

  const s = data?.summary || {};
  const paid = data?.payment_modes || {};
  const modes = [...new Set(["cash", "upi", "card", ...Object.keys(paid)])].map((key, i) => ({
    key,
    name: MODES[key] || key,
    value: paid[key]?.total_amount || 0,
    count: paid[key]?.count || 0,
    color: COLOR[key] || CHART_COLORS[3 + (i % 3)],
  }));
  const ring = modes.filter((m) => m.value > 0);
  const trend = [...(data?.daily_summary || [])]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((d) => ({ ...d, total_amount: Number(d.total_amount), paid_amount: Number(d.paid_amount) }));
  const discounts = (data?.discount_stats || []).filter((d) => d.usage_count > 0);

  return (
    <div className="hx-bill">
      <div className="hx-bill-range">
        {PRESETS.map(([label, days]) => (
          <button key={label} type="button" aria-pressed={range.preset === label} onClick={() => pick(label, days)}>{label}</button>
        ))}
        <label>From <input type="date" value={range.from} max={range.to || undefined} onChange={custom("from")} /></label>
        <label>To <input type="date" value={range.to} min={range.from || undefined} onChange={custom("to")} /></label>
      </div>

      {failed && <p className="hx-bill-empty">The billing numbers could not be loaded. Pick the dates again or refresh the page.</p>}

      <div className="hx-bill-cards">
        <MetricCard tone="green" icon={FileText} label="Total billed" value={rupees(s.total_billed_amount)} detail={`${s.total_invoices ?? 0} invoices`} />
        <MetricCard tone="lavender" icon={TrendingUp} label="Payments received" value={rupees(s.total_payment_amount)} detail={`${s.total_payments ?? 0} transactions`} />
        <MetricCard tone="cream" icon={Clock} label="Outstanding" value={rupees(s.total_unpaid_amount)} detail={`${s.unpaid_invoices ?? 0} unpaid`} />
        <MetricCard icon={DollarSign} label="Avg invoice" value={rupees(s.avg_invoice_amount)} detail={`Collection ${Math.round(s.collection_efficiency || 0)}%`} />
      </div>

      <ul className="hx-bill-modes">
        {modes.map((m) => (
          <li key={m.key}>
            <span><i style={{ background: m.color }} />{m.name}</span>
            <strong>{rupees(m.value)}</strong>
            <small>{m.count} payment{m.count === 1 ? "" : "s"}</small>
          </li>
        ))}
      </ul>

      <div className="hx-bill-charts">
        <figure>
          {trend.length ? (
            <HxSeries
              data={trend}
              x="date"
              money={(v) => `₹${v > 999 ? `${(v / 1000).toFixed(0)}k` : v}`}
              series={[
                { key: "total_amount", name: "Billed", color: CHART_COLORS[0], fill: "#A39AF5", type: "area", format: rupees },
                { key: "paid_amount", name: "Collected", color: "#A39AF5", fill: "#A6E89B", type: "area", format: rupees },
              ]}
            />
          ) : <p className="hx-bill-empty">No bills in these dates</p>}
          {!range.from && !range.to && <figcaption>Graph: last 30 days</figcaption>}
        </figure>
        <figure>
          {ring.length ? <HxDonut data={ring} colors={ring.map((m) => m.color)} format={rupees} /> : <p className="hx-bill-empty">No payments in these dates</p>}
        </figure>
      </div>

      {discounts.length > 0 && (
        <div className="hxp-table-wrap" style={{ marginTop: 20 }}>
          <table className="hxp-table">
            <thead><tr><th>Discount code</th><th>Discount</th><th style={{ textAlign: "right" }}>Usage</th></tr></thead>
            <tbody>
              {discounts.map((d) => (
                <tr key={d.discount_id}>
                  <td><div style={{ fontWeight: 600 }}>{d.discount_code}</div><div style={{ fontSize: 12, color: "#6B6B75" }}>{d.discount_name}</div></td>
                  <td><StatusBadge label={`${d.discount_value}% OFF`} tone="lavender" /></td>
                  <td style={{ textAlign: "right", fontWeight: 600 }}>{d.usage_count} times</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
