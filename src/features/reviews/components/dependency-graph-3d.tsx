"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { ReviewDetails } from "@/lib/github";

type GraphNode = ReviewDetails["graph"]["nodes"][number];
type GraphLink = ReviewDetails["graph"]["links"][number];
type ReviewForceGraphProps = {
  graphData: { nodes: GraphNode[]; links: GraphLink[] };
  width: number;
  height: number;
  backgroundColor: string;
  nodeLabel: string;
  nodeColor: (node: GraphNode) => string;
  nodeVal: (node: GraphNode) => number;
  linkLabel: string;
  linkColor: () => string;
  linkOpacity: number;
  linkDirectionalParticles: number;
  linkDirectionalParticleSpeed: number;
  showNavInfo: boolean;
};

const ForceGraph3D = dynamic(
  () => import("react-force-graph-3d"),
  { ssr: false },
) as unknown as ComponentType<ReviewForceGraphProps>;

export function DependencyGraph3d({
  graph,
}: {
  graph: ReviewDetails["graph"];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 900, height: 520 });
  const data = useMemo(() => graph, [graph]);

  useEffect(() => {
    const node = containerRef.current;

    if (!node) {
      return;
    }

    const update = () => {
      setSize({
        width: Math.max(320, node.clientWidth),
        height: Math.max(360, node.clientHeight),
      });
    };
    const observer = new ResizeObserver(update);
    observer.observe(node);
    update();

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="h-full min-h-[420px] overflow-hidden">
      <ForceGraph3D
        graphData={data}
        width={size.width}
        height={size.height}
        backgroundColor="#0b0b0d"
        nodeLabel="label"
        nodeColor={(node) => node.color}
        nodeVal={(node) => node.value}
        linkLabel="label"
        linkColor={() => "rgba(255,255,255,0.28)"}
        linkOpacity={0.42}
        linkDirectionalParticles={1}
        linkDirectionalParticleSpeed={0.004}
        showNavInfo={false}
      />
    </div>
  );
}
