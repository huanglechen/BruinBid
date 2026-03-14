SHELL := /bin/bash

.PHONY: admin-user
admin-user:
	@set -euo pipefail; \
	read -p "Admin email: " EMAIL; \
	read -s -p "Admin password: " PASSWORD; echo ""; \
	if [[ -z "$$EMAIL" || -z "$$PASSWORD" ]]; then echo "Email and password are required."; exit 1; fi; \
	EMAIL="$$EMAIL" PASSWORD="$$PASSWORD" node scripts/create-admin.js
