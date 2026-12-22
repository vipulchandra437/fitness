import { createFileRoute } from "@tanstack/react-router";
import { ConsistencyApp } from "@/components/consistency/app";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return <ConsistencyApp />;
}
