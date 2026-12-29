# PantryPilot: agentic meal and grocery planner for shared student flats

**Hackathon:** ChaiAndCode  
**Tracks:** Agentic AI, Full Stack Development  
**Round:** Idea PDF  
**Prototype:** included in this zip

## Problem

Students sharing a flat waste food and money because nobody tracks what is in the kitchen or who buys what. Milk expires, rice runs out on a weeknight, and the grocery bill is argued over after the fact.

## Who faces it

University students and young professionals sharing a kitchen, especially flats with mixed diets and tight weekly budgets.

## Proposed solution

PantryPilot is a multi-step agent with a full-stack product around it. It reads the shared pantry inventory and each flatmate's budget and dietary preferences, plans meals for the week, works out which ingredients are missing, and produces a grocery list split by cost. When someone logs a meal as cooked or an item as used, the agent updates inventory and revises the rest of the plan.

Each step is visible:

1. Check pantry
2. Plan meals
3. Find gaps
4. Split costs

## Core features

1. Shared pantry inventory with quantities and expiry dates
2. Flatmate profiles: budget and dietary preferences
3. Agent-generated weekly meal plan with a step-by-step trace
4. Grocery list with estimated cost, split per flatmate
5. Expiry alerts and use-soon recipe suggestions
6. Re-planning when inventory changes

## Technical approach

- React + TypeScript frontend
- Node/Express backend
- SQLite for pantry, flatmates, and saved plans
- Rule-based agent pipeline by default
- Optional LLM note when an API key is set
- Seeded demo flat so reviewers can run the agent immediately

## Practical value

The product reduces wasted food, makes the weekly shop explicit, and gives each flatmate a fair share of the bill. It fits both ChaiAndCode tracks: the agent is the core workflow, and the inventory, profiles, and grocery split make it a usable full-stack app.

## Planned later improvements

1. Stronger expiry-based suggestions that use leftover quantities
2. Cost history across weeks
3. Shared notifications when a staple hits zero
