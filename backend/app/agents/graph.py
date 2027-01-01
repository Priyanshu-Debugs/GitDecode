from typing import Literal
from langgraph.graph import StateGraph, START, END
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage
import enum
from pydantic import BaseModel, Field

from .state import AgentState
from .nodes.visualizer import visualizer_node
from .nodes.code_qa import code_qa_node
from .nodes.blast_radius import blast_radius_node
from .nodes.guardrail import guardrail_node
from .nodes.repo_summary import repo_summary_node
from .prompts import SUPERVISOR_PROMPT

from app.services.llm_factory import resolve_llm_from_state

class RouteEnum(str, enum.Enum):
    VISUALIZE = "VISUALIZE"
    QA = "QA"
    IMPACT = "IMPACT"
    GUARDRAIL = "GUARDRAIL"
    REPO_SUMMARY = "REPO_SUMMARY"

class RouteDecision(BaseModel):
    decision: RouteEnum = Field(description="The routing decision for the user's query.")
    reason: str = Field(
        default="",
        description="One concise sentence explaining why this agent was chosen for the user's query.",
    )

async def supervisor_node(state: AgentState) -> dict:
    """
    Supervisor node that classifies intent using Gemini/dynamic LLM and routes the query.
    """
    llm = resolve_llm_from_state(state)
    user_query = state.get("user_query", "")
    if not user_query and state.get("messages"):
        user_query = state["messages"][-1].content
        if hasattr(user_query, "content"):
            user_query = user_query.content

    # Fast deterministic route for commit-metadata questions so short queries like
    # "Tell me the latest commit." never get misclassified as GUARDRAIL or burn LLM quota.
    q_lower = str(user_query or "").lower()
    _commit_phrases = (
        "latest commit",
        "last commit",
        "recent commit",
        "commit sha",
        "commit hash",
        "commit message",
        "which commit",
    )
    _viz_phrases = ("diagram", "visualize", "chart", "draw", "graph")
    if any(p in q_lower for p in _commit_phrases) and not any(v in q_lower for v in _viz_phrases):
        return {
            "routing_decision": RouteEnum.QA.value,
            "routing_reason": "Routed commit metadata question directly to QA database lookup.",
        }

    system_msg = SystemMessage(content=SUPERVISOR_PROMPT)
    classification_prompt = f"User Query: {user_query}"
    reason = ""
    
    # Bind the structured output Pydantic model for reliable routing
    try:
        router_llm = llm.with_structured_output(RouteDecision)
        response = await router_llm.ainvoke([system_msg, classification_prompt])
        decision = response.decision.value
        reason = (response.reason or "").strip()
    except Exception as e:
        import logging
        logger = logging.getLogger(__name__)
        logger.warning(f"Structured output failed for routing, attempting fallback: {e}")
        # Fallback: Ask LLM for JSON directly and parse it
        try:
            import json
            fallback_prompt = (
                "You MUST return ONLY valid JSON matching this schema: "
                "{\"decision\": \"VISUALIZE\" | \"QA\" | \"IMPACT\" | \"GUARDRAIL\" | \"REPO_SUMMARY\", "
                "\"reason\": \"one concise sentence\"}. "
                "Do not include markdown code blocks or any other text."
            )
            fallback_res = await llm.ainvoke([system_msg, SystemMessage(content=fallback_prompt), classification_prompt])
            content = fallback_res.content
            if isinstance(content, str):
                content = content.replace("```json", "").replace("```", "").strip()
                parsed = json.loads(content)
                decision = parsed.get("decision", "GUARDRAIL")
                reason = str(parsed.get("reason", "")).strip()
                if decision not in [e.value for e in RouteEnum]:
                    decision = "GUARDRAIL"
            else:
                decision = "GUARDRAIL"
        except Exception as fallback_e:
            logger.warning(f"Fallback routing failed: {fallback_e}")
            decision = "GUARDRAIL"
            reason = "Defaulted to guardrail because intent classification failed."

    if not reason:
        reason = f"Selected {decision} based on the user's request."
        
    return {"routing_decision": decision, "routing_reason": reason}

def route_decision(state: AgentState) -> Literal["VISUALIZE", "QA", "IMPACT", "GUARDRAIL", "REPO_SUMMARY"]:
    decision = state.get("routing_decision")
    if decision == "VISUALIZE":
        return "VISUALIZE"
    elif decision == "QA":
        return "QA"
    elif decision == "IMPACT":
        return "IMPACT"
    elif decision == "REPO_SUMMARY":
        return "REPO_SUMMARY"
    else:
        return "GUARDRAIL"

# Compile the LangGraph
workflow = StateGraph(AgentState)

# Add nodes
workflow.add_node("supervisor", supervisor_node)
workflow.add_node("VISUALIZE", visualizer_node)
workflow.add_node("QA", code_qa_node)
workflow.add_node("IMPACT", blast_radius_node)
workflow.add_node("GUARDRAIL", guardrail_node)
workflow.add_node("REPO_SUMMARY", repo_summary_node)

# Add edges
workflow.add_edge(START, "supervisor")

# Conditional edges from supervisor based on routing_decision
workflow.add_conditional_edges("supervisor", route_decision)

# All specialized nodes route to END
workflow.add_edge("VISUALIZE", END)
workflow.add_edge("QA", END)
workflow.add_edge("IMPACT", END)
workflow.add_edge("GUARDRAIL", END)
workflow.add_edge("REPO_SUMMARY", END)

# Compile graph
graph = workflow.compile()
