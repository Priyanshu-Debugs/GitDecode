from typing import Dict, Any
from langchain_core.messages import SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from ..state import AgentState
from ..prompts import GUARDRAIL_PROMPT
import logging

from app.services.llm_factory import resolve_llm_from_state

logger = logging.getLogger(__name__)

async def guardrail_node(state: AgentState) -> Dict[str, Any]:
    """
    Fast-response agent for greetings or out-of-scope queries.
    Bypasses RAG entirely and uses an LLM for a polite refusal.
    """
    llm = resolve_llm_from_state(state)
    
    messages = [
        SystemMessage(content=GUARDRAIL_PROMPT),
        *state.get("messages", [])
    ]
    
    logger.info("Invoking Guardrail Agent for out-of-scope query.")
    try:
        response = await llm.ainvoke(messages, config={"tags": ["final_answer"]})
    except Exception as e:
        logger.exception("Error in Guardrail Agent LLM invocation: %s", e)
        from langchain_core.messages import AIMessage
        response = AIMessage(
            content="I ran into an issue while answering that request. Please try again in a moment."
        )

    if hasattr(response, "additional_kwargs"):
        response.additional_kwargs["trace_steps"] = [
            {
                "title": "Scope check complete",
                "summary": "Handled directly without repository retrieval",
                "details": ["Query classified as a greeting or outside repository scope."],
            }
        ]
    
    return {"messages": [response]}
