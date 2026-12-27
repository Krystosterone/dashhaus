import { useMemo } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { HaValveTile } from "./HaValveTile";
import { HaProvider } from "@dashhaus/core";
import { createHaStore } from "@dashhaus/core";
import { createDemoValveHaTransport } from "@dashhaus/core/demo";

const meta = {
  title: "Orb/Connected/Valve",
  parameters: { layout: "centered" },
} satisfies Meta;
export default meta;

type Story = StoryObj<typeof meta>;

/** The real store, mapper, actions and history path over an injected demo transport. */
function DemoConnectedValve() {
  const store = useMemo(() => createHaStore(createDemoValveHaTransport()), []);
  return (
    <HaProvider store={store}>
      <div style={{ width: 420, maxWidth: "90vw", display: "grid", gap: 8 }}>
        <HaValveTile entityId="valve.water_main" />
        <HaValveTile entityId="valve.garden_beds" footprint="compact" />
      </div>
    </HaProvider>
  );
}

export const InjectedTransport: Story = { render: () => <DemoConnectedValve /> };
