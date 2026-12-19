.PHONY: setup test lint diagrams research research-test clean

PYTHON_DIR := experiments/python/supply_chain_automation
MINING_DIR := experiments/python/process_mining
TS_DIR := experiments/typescript/customer_triage_agent

setup:
	python3 -m venv $(PYTHON_DIR)/.venv
	. $(PYTHON_DIR)/.venv/bin/activate && pip install -r $(PYTHON_DIR)/requirements-dev.txt
	python3 -m venv $(MINING_DIR)/.venv
	. $(MINING_DIR)/.venv/bin/activate && pip install -r $(MINING_DIR)/requirements-dev.txt
	cd $(TS_DIR) && npm install

test:
	. $(PYTHON_DIR)/.venv/bin/activate && pytest $(PYTHON_DIR)/tests -q
	. $(PYTHON_DIR)/.venv/bin/activate && ruff check $(PYTHON_DIR)/src $(PYTHON_DIR)/tests
	. $(MINING_DIR)/.venv/bin/activate && pytest $(MINING_DIR)/tests -q
	. $(MINING_DIR)/.venv/bin/activate && ruff check $(MINING_DIR)/src $(MINING_DIR)/tests
	cd $(TS_DIR) && npm test
	cd $(TS_DIR) && npm run typecheck

lint:
	. $(PYTHON_DIR)/.venv/bin/activate && ruff check $(PYTHON_DIR)/src $(PYTHON_DIR)/tests
	. $(MINING_DIR)/.venv/bin/activate && ruff check $(MINING_DIR)/src $(MINING_DIR)/tests
	cd $(TS_DIR) && npm run typecheck

diagrams:
	python3 scripts/export_mermaid.py

# State of Work: downloads public data once (~1.3 GB, cached), then rebuilds research/out/
research:
	cd research && uv run sow build contabilidade

research-test:
	cd research && uv run pytest
	cd research && uv run ruff check .
	cd research && uv run ruff format --check .

clean:
	rm -rf $(PYTHON_DIR)/.venv $(MINING_DIR)/.venv $(TS_DIR)/node_modules
