"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_1 = require("prisma/config");
const adapter_pg_1 = require("@prisma/adapter-pg");
const pg_1 = require("pg");
const pool = new pg_1.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new adapter_pg_1.PrismaPg(pool);
exports.default = (0, config_1.defineConfig)({
    earlyAccess: true,
    client: {
        adapter,
    },
});
//# sourceMappingURL=prisma.config.js.map