.PHONY: setup test lint diagrams clean

PYTHON_DIR := experiments/python/supply_chain_automation
TS_DIR := experiments/typescript/customer_triage_agent

setup:
	python3 -m venv $(PYTHON_DIR)/.venv
	. $(PYTHON_DIR)/.venv/bin/activate && pip install -r $(PYTHON_DIR)/requirements-dev.txt
	cd $(TS_DIR) && npm install

test:
	. $(PYTHON_DIR)/.venv/bin/activate && pytest $(PYTHON_DIR)/tests -q
	. $(PYTHON_DIR)/.venv/bin/activate && ruff check $(PYTHON_DIR)/src $(PYTHON_DIR)/tests
	cd $(TS_DIR) && npm test
	cd $(TS_DIR) && npm run typecheck

lint:
	. $(PYTHON_DIR)/.venv/bin/activate && ruff check $(PYTHON_DIR)/src $(PYTHON_DIR)/tests
	cd $(TS_DIR) && npm run typecheck

diagrams:
	python3 scripts/export_mermaid.py

clean:
	rm -rf $(PYTHON_DIR)/.venv $(TS_DIR)/node_modules
