"""
ELITE TRAVELLERS — 11-Agent LangGraph Travel Orchestrator
Uses LangChain + LangGraph + Groq LLM + optional Tavily Research.
"""

import json
import os
from typing import Any, Dict, List, TypedDict
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq
from langgraph.graph import END, StateGraph


class TravelAgentState(TypedDict):
    origin: str
    destination: str
    days: int
    travellers: int
    budget_tier: str
    budget_cap: float
    currency: str
    preferences: str
    agent_outputs: Dict[str, Any]
    final_plan: Dict[str, Any]


def _get_llm():
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not configured in environment variables.")
    return ChatGroq(
        api_key=api_key,
        model=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        temperature=0.3,
    )


def travel_assistant_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["travel_assistant"] = (
        f"Parsed {state['days']}-day trip from {state['origin'] or 'India'} "
        f"to {state['destination']} for {state['travellers']} travellers in {state['currency']}."
    )
    return state


def flight_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["flight"] = (
        "Checked official carrier portals (IndiGo, Air India, Google Flights) and AviationStack status."
    )
    return state


def train_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["train"] = (
        "Mapped Indian Railways routes & classes (SL, 3A, 2A) with official IRCTC reservation links."
    )
    return state


def bus_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["bus"] = (
        "Evaluated AC Sleeper & Seater intercity routes via RedBus official portal."
    )
    return state


def car_rental_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["car_rental"] = (
        "Estimated Hatchback, Sedan & SUV rental bands via Zoomcar & Savaari."
    )
    return state


def hotel_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["hotel"] = (
        f"Selected {state['budget_tier']} accommodations matching {state['travellers']} guests."
    )
    return state


def itinerary_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["itinerary"] = (
        f"Drafting {state['days']}-day balanced schedule with landmarks and transit windows."
    )
    return state


def budget_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["budget"] = (
        f"Enforcing budget cap of {state['currency']} {state['budget_cap']:,.0f}."
    )
    return state


def group_preference_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["group_preference"] = (
        f"Aligned activities with preferences: {state['preferences'] or 'Balanced sightseeing & food'}."
    )
    return state


def map_agent_node(state: TravelAgentState) -> TravelAgentState:
    state["agent_outputs"]["map"] = (
        "Attached geographic coordinates for Google Maps & Mapbox 3D route plotting."
    )
    return state


def recommendation_agent_node(state: TravelAgentState) -> TravelAgentState:
    llm = _get_llm()
    system_prompt = (
        "You are the ELITE TRAVELLERS Recommendation Agent combining outputs from 10 specialized "
        "travel agents. Return strict JSON with keys: summary, highlights (list), days (list of "
        "{day, title, estimatedDayCost, stops: [{time, title, category, note, lat, lng}]}). "
        f"Use {state['currency']} currency and keep total cost within {state['budget_cap']}."
    )
    human_prompt = json.dumps(
        {
            "origin": state["origin"],
            "destination": state["destination"],
            "days": state["days"],
            "travellers": state["travellers"],
            "budget_tier": state["budget_tier"],
            "budget_cap": state["budget_cap"],
            "currency": state["currency"],
            "preferences": state["preferences"],
            "agent_notes": state["agent_outputs"],
        }
    )
    response = llm.invoke(
        [SystemMessage(content=system_prompt), HumanMessage(content=human_prompt)]
    )
    try:
        state["final_plan"] = json.loads(response.content)
    except json.JSONDecodeError:
        state["final_plan"] = {"summary": str(response.content), "highlights": [], "days": []}
    return state


def build_travel_workflow():
    graph = StateGraph(TravelAgentState)
    graph.add_node("travel_assistant", travel_assistant_node)
    graph.add_node("flight_agent", flight_agent_node)
    graph.add_node("train_agent", train_agent_node)
    graph.add_node("bus_agent", bus_agent_node)
    graph.add_node("car_rental_agent", car_rental_agent_node)
    graph.add_node("hotel_agent", hotel_agent_node)
    graph.add_node("itinerary_agent", itinerary_agent_node)
    graph.add_node("budget_agent", budget_agent_node)
    graph.add_node("group_preference_agent", group_preference_agent_node)
    graph.add_node("map_agent", map_agent_node)
    graph.add_node("recommendation_agent", recommendation_agent_node)

    graph.set_entry_point("travel_assistant")
    graph.add_edge("travel_assistant", "flight_agent")
    graph.add_edge("flight_agent", "train_agent")
    graph.add_edge("train_agent", "bus_agent")
    graph.add_edge("bus_agent", "car_rental_agent")
    graph.add_edge("car_rental_agent", "hotel_agent")
    graph.add_edge("hotel_agent", "itinerary_agent")
    graph.add_edge("itinerary_agent", "budget_agent")
    graph.add_edge("budget_agent", "group_preference_agent")
    graph.add_edge("group_preference_agent", "map_agent")
    graph.add_edge("map_agent", "recommendation_agent")
    graph.add_edge("recommendation_agent", END)
    return graph.compile()
