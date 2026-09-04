import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { naira } from "@/lib/api";

type RevenuePoint = { date: string; revenue: number };

const revenueConfig: ChartConfig = {
  revenue: { label: "Platform Revenue", color: "var(--color-purple-600)" },
};

export function RevenueOverTimeChart({ data }: { data: RevenuePoint[] }) {
  const formatted = data.map((d) => ({
    ...d,
    label: new Date(d.date).toLocaleDateString("en-NG", { day: "numeric", month: "short" }),
  }));

  return (
    <ChartContainer config={revenueConfig} className="aspect-auto h-[260px] w-full">
      <AreaChart data={formatted} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-purple-600)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--color-purple-600)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--hairline)" strokeDasharray="3 3" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          fontSize={11}
          tick={{ fill: "var(--color-muted-ink)" }}
          minTickGap={24}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          fontSize={11}
          tick={{ fill: "var(--color-muted-ink)" }}
          tickFormatter={(v) => naira(Math.round(v / 100))}
          width={70}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelKey="label"
              formatter={(value) => naira(Math.round(Number(value) / 100))}
            />
          }
        />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke="var(--color-purple-600)"
          strokeWidth={2}
          fill="url(#revenueFill)"
        />
      </AreaChart>
    </ChartContainer>
  );
}

type TicketMixSlice = { type: string; count: number };

const ticketMixConfig: ChartConfig = {
  Paid: { label: "Paid", color: "var(--color-navy-900)" },
  Invitation: { label: "Invitation", color: "var(--color-purple-600)" },
};

const MIX_COLORS = ["var(--color-navy-900)", "var(--color-purple-600)", "var(--color-blush-200)"];

export function TicketMixChart({ data }: { data: TicketMixSlice[] }) {
  return (
    <ChartContainer config={ticketMixConfig} className="aspect-auto h-[260px] w-full">
      <PieChart>
        <ChartTooltip content={<ChartTooltipContent nameKey="type" hideLabel />} />
        <Pie
          data={data}
          dataKey="count"
          nameKey="type"
          innerRadius={55}
          outerRadius={90}
          paddingAngle={2}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={MIX_COLORS[i % MIX_COLORS.length]} />
          ))}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
}