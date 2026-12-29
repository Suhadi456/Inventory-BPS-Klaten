"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/utils/format";

export interface MonthlyChartPoint {
  monthKey: string;
  label: string;
  masuk: number;
  keluar: number;
}

export default function MonthlyFlowChart({ data }: { data: MonthlyChartPoint[] }) {
  if (!data.length) {
    return (
      <div className="flex h-[270px] items-center justify-center text-sm text-slate-400">
        Belum ada data mutasi bulanan untuk ditampilkan.
      </div>
    );
  }

  return (
    <div className="h-[275px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
          barGap={6}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
            dy={6}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            tick={{ fill: "#64748B", fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            contentStyle={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E2E8F0",
              borderRadius: "12px",
              boxShadow: "0 10px 25px -5px rgba(15, 41, 66, 0.12)",
              fontSize: "12px",
            }}
            formatter={(value: number, name: string) => [
              `${formatNumber(value)} unit`,
              name === "masuk" ? "Barang Masuk" : "Barang Keluar",
            ]}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: "12px", paddingBottom: "10px" }}
            formatter={(value: string) =>
              value === "masuk" ? "Barang Masuk" : "Barang Keluar"
            }
          />
          <Bar
            dataKey="masuk"
            name="masuk"
            fill="#059669"
            radius={[6, 6, 0, 0]}
            maxBarSize={30}
          />
          <Bar
            dataKey="keluar"
            name="keluar"
            fill="#DC2626"
            radius={[6, 6, 0, 0]}
            maxBarSize={30}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
