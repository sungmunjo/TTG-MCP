psql -v ON_ERROR_STOP=1 -v mcp_password="$MCP_DB_PASSWORD" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /sql/create-mcp-role.sql
