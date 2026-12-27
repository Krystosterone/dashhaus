import { useMemo } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { HaValveModule } from "./HaValveModule";
import { HaProvider } from "@dashhaus/core";
import { createHaStore } from "@dashhaus/core";
import { createDemoValveHaTransport } from "@dashhaus/core/demo";

const meta = {
  title: "Field/Connected/Valve",
  parameters: { layout: "centered" },
} satisfies Meta;
export default meta;

type Story = StoryObj<typeof meta>;

function DemoConnectedValve() {
  const store = useMemo(() => createHaStore(createDemoValveHaTransport()), []);
  return (
    <HaProvider store={store}>
      <div style={{ width: 340, maxWidth: "90vw", display: "grid", gap: 8 }}>
        <HaValveModule entityId="valve.water_main" />
        <HaValveModule entityId="valve.garden_beds" />
        <HaValveModule entityId="valve.water_main" footprint="compact" />
      </div>
    </HaProvider>
  );
}

/** The same skin-free hook orb's valve tile uses, over the demo transport: every module follows the store. */
export const InjectedTransport: Story = { render: () => <DemoConnectedValve /> };
