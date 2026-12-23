// Canonical strategic policy; keep rendered documentation and agent guidance derived.
import {readFileSync} from "node:fs";

export const vision=JSON.parse(readFileSync(new URL("../docs/vision.json",import.meta.url),"utf8"));

export function renderVision(){
  const section=(title,entries)=>["## "+title,"",...entries.flatMap(([name,description])=>["### "+name,"",description,""])].join("\n");
  return [
    "# "+vision.title,"",
    "<!-- Generated from docs/vision.json by scripts/generate-docs.mjs. Edit the canonical JSON, not this file. -->","",
    "## Mission","",vision.mission,"",
    "## Compact guidance for agents","",vision.agentSummary,"",
    section("Foundational principles",vision.principles),
    section("Acceptance milestones",vision.milestones),
    section("Scope and engineering discipline",vision.boundaries),
    "## Success metrics","",...vision.metrics.map(metric=>"- "+metric),"",
    "## Related documents","",
    "- [Development roadmap](ROADMAP.md): current priorities and implementation evidence.",
    "- [Architecture](ARCHITECTURE.md): mechanisms and technical boundaries.",
    "- [Evolution Protocol](EVOLUTION.md): reproducible research and knowledge exchange.",
    "- [Agent guide](../AGENTS.md): engineering entry point.",
    "- [Generated implementation reference](generated/index.md): current capabilities.",""
  ].join("\n");
}
