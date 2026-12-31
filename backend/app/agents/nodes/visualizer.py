import logging
from typing import Dict, Any
from langchain_core.messages import SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from ..state import AgentState
from ..prompts import VISUALIZER_PROMPT
from ..trace_utils import emit_trace
from app.api.dependencies import get_pg

from app.services.llm_factory import resolve_llm_from_state

logger = logging.getLogger(__name__)

async def visualizer_node(state: AgentState) -> Dict[str, Any]:
    """
    Agent that reads JSON graph from Supabase and outputs Mermaid.js syntax for graph visualization.
    """
    pg_client = get_pg()
    llm = resolve_llm_from_state(state)
    
    # 1. Fetch JSON dependency graph
    await emit_trace(
        "graph_load",
        "Reading import dependency graph",
        "Loading repository module relationships…",
        status="active",
    )
    graph = await pg_client.get_repo_graph(state["repo_id"], state["user_id"])
    if not graph or not graph.get("graph_data"):
        await emit_trace("graph_load", "Reading import dependency graph", "No graph data found", status="complete")
        return {"messages": [SystemMessage(content="graph TD\n  Start[Codebase not synced] --> End[Sync repository to visualize]")]}

    graph_data = graph["graph_data"]
    nodes = graph_data.get("nodes", [])
    edges = graph_data.get("edges", [])
    file_count = sum(1 for n in nodes if n.get("type") == "file")
    edge_count = sum(1 for e in edges if e.get("type") == "IMPORTS")
    await emit_trace(
        "graph_load",
        "Loaded import dependency graph",
        f"{file_count} file node(s) · {edge_count} IMPORTS edge(s)",
        status="complete",
    )

    # Format the graph data to pass as context (specifically file nodes and IMPORTS edges)
    context = "Repository Dependency Graph:\nNodes:\n"
    for n in nodes:
        if n.get("type") == "file":
            context += f"- {n['id']}\n"
            
    context += "\nEdges (Imports):\n"
    for e in edges:
        if e.get("type") == "IMPORTS":
            context += f"- {e['source']} -> {e['target']}\n"
    
    # Truncate context if necessary to fit context window
    context_window = (state.get("llm_config") or {}).get("context_window", 1_000_000)
    max_chars = int(context_window * 3)
    if len(context) > max_chars:
        logger.warning(f"Visualizer context exceeds model limits ({len(context)} chars > {max_chars} chars). Truncating.")
        context = context[:max_chars - 100] + "\n\n[CONTEXT TRUNCATED TO FIT MODEL LIMITS]"
    
    messages = [
        SystemMessage(content=VISUALIZER_PROMPT),
        *state.get("messages", []),
        SystemMessage(content=f"Context:\n{context}\n\nOUTPUT RULE: Output ONLY the single ```mermaid ... ``` code block. Do NOT output <think>, <thinking>, internal reasoning, or conversational text.")
    ]
    
    await emit_trace(
        "synthesis",
        "Generating Mermaid diagram",
        "Mapping module dependencies into clean visual syntax…",
        status="active",
    )
    response = await llm.ainvoke(messages, config={"tags": ["final_answer"]})
    trace_steps = [
        {
            "title": "Graph loaded for diagram",
            "summary": f"{file_count} file node(s) and {edge_count} IMPORTS edge(s)",
            "details": ["Generating Mermaid.js diagram strictly from indexed graph relationships."],
        }
    ]
    if hasattr(response, "additional_kwargs"):
        response.additional_kwargs["trace_steps"] = trace_steps
    
    return {"messages": [response]}
