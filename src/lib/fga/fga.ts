import { OpenFgaClient, CredentialsMethod } from '@openfga/sdk';

const fgaClient = new OpenFgaClient({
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

export const addPolicyRelation = async (
  userEmail: string,
  documentId: string,
  relation: 'owner' | 'viewer' = 'owner',
) => {
  await fgaClient.write({
    writes: [
      {
        user: `user:${userEmail}`,
        relation,
        object: `policy_document:${documentId}`,
      },
    ],
  });
};

export const deletePolicyRelation = async (
  userEmail: string,
  documentId: string,
  relation: 'owner' | 'viewer' = 'owner',
) => {
  await fgaClient.write({
    deletes: [
      {
        user: `user:${userEmail}`,
        relation,
        object: `policy_document:${documentId}`,
      },
    ],
  });
};

export const checkPolicyAccess = async (
  userEmail: string,
  documentId: string,
  relation: 'owner' | 'viewer' = 'owner',
): Promise<boolean> => {
  const { allowed } = await fgaClient.check({
    user: `user:${userEmail}`,
    relation,
    object: `policy_document:${documentId}`,
  });
  return allowed ?? false;
};
