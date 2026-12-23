"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
app_1.app.listen(env_1.env.PORT, () => {
    console.log(`Server running on port ${env_1.env.PORT} in ${env_1.env.NODE_ENV} mode`);
});
//# sourceMappingURL=server.js.map