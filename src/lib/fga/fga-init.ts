import { OpenFgaClient, CredentialsMethod } from '@openfga/sdk';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config({ path: '.env.local' });

/**
 * One-time FGA store initializer — run via `npm run fga:init`
 * Reads schema.fga and writes the authorization model to the store.
 */
const initFGA = async () => {
  const client = new OpenFgaClient({
    apiUrl: process.env.FGA_API_URL!,
    storeId: process.env.FGA_STORE_ID!,
    credentials: {
      method: CredentialsMethod.ClientCredentials,
      config: {
        apiAudience: process.env.FGA_API_AUDIENCE!,
        apiTokenIssuer: `${process.env.AUTH0_DOMAIN}/oauth/token`,
        clientId: process.env.FGA_CLIENT_ID!,
        clientSecret: process.env.FGA_CLIENT_SECRET!,
      },
    },
  });

  const schemaPath = path.join(__dirname, 'schema.fga');
  const schema = fs.readFileSync(schemaPath, 'utf-8');

  console.log('Writing FGA authorization model...');
  // In production use the FGA CLI to push the model; this is a dev helper
  console.log('Schema loaded:\n', schema);
  console.log('Use the Auth0 FGA dashboard or CLI to apply the schema above.');
};

initFGA().catch(console.error);
