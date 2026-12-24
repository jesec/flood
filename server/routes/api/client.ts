import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';
import {clientCapabilitiesSchema} from '@shared/schema/ClientCapabilities';
import {clientSettingsSchema, setClientSettingsSchema} from '@shared/schema/ClientSettings';
import type {SetClientSettingsOptions} from '@shared/types/api/client';
import type {ClientSettings} from '@shared/types/ClientSettings';
import type {FastifyInstance, FastifyReply, FastifyRequest} from 'fastify';
import {ZodTypeProvider} from 'fastify-type-provider-zod';
import {boolean, strictObject, z} from 'zod';

import {getRequiredAuthContext} from '../../middleware/authenticate';
import requireAdmin from '../../middleware/requireAdmin';
import DelugeClientGatewayService from '../../services/Deluge/clientGatewayService';

const SAFE_CLIENT_SETTINGS: Array<keyof ClientSettings> = ['throttleGlobalDownSpeed', 'throttleGlobalUpSpeed'];

const clientRoutes = async (fastify: FastifyInstance) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.get(
    '/connection-test',
    {
      schema: {
        summary: 'Test client connection',
        description: 'Check torrent client connectivity.',
        tags: ['Client'],
        security: [{User: []}],
        response: {
          200: strictObject({
            isConnected: boolean(),
          }),
        },
      },
    },
    async (req): Promise<{isConnected: boolean}> => {
      const authedContext = getRequiredAuthContext(req);
      await authedContext.services.clientGatewayService.testGateway();
      return {isConnected: true};
    },
  );

  typedFastify.get(
    '/capabilities',
    {
      schema: {
        summary: 'Get client capabilities',
        description: 'Fetch the capabilities of the connected torrent client.',
        tags: ['Client'],
        security: [{User: []}],
        response: {
          200: clientCapabilitiesSchema,
        },
      },
    },
    async (req): Promise<ClientCapabilities> => {
      const authedContext = getRequiredAuthContext(req);
      const {clientGatewayService} = authedContext.services;
      return clientGatewayService.getCapabilities(clientGatewayService instanceof DelugeClientGatewayService);
    },
  );

  typedFastify.get(
    '/labels',
    {
      schema: {
        summary: 'List native labels',
        description: 'List the labels configured in the connected Deluge client.',
        tags: ['Client'],
        security: [{User: []}],
        response: {
          200: z.array(z.string()),
        },
      },
    },
    async (req): Promise<string[]> => {
      const {clientGatewayService} = getRequiredAuthContext(req).services;
      if (!(clientGatewayService instanceof DelugeClientGatewayService)) {
        throw new Error('The connected client does not expose native labels.');
      }
      return clientGatewayService.getNativeLabels();
    },
  );

  typedFastify.get(
    '/settings',
    {
      schema: {
        summary: 'Get client settings',
        description: 'Fetch current torrent client settings.',
        tags: ['Client'],
        security: [{User: []}],
        response: {
          200: clientSettingsSchema,
        },
      },
    },
    async (req): Promise<ClientSettings> => {
      const authedContext = getRequiredAuthContext(req);
      return authedContext.services.clientGatewayService.getClientSettings();
    },
  );

  const enforceAdminForSensitiveSettings = async (
    req: FastifyRequest<{Body: SetClientSettingsOptions}>,
    reply: FastifyReply,
  ) => {
    getRequiredAuthContext(req);
    if (
      Object.keys(req.body ?? {}).some((key) => {
        return !SAFE_CLIENT_SETTINGS.includes(key as keyof ClientSettings);
      })
    ) {
      await requireAdmin(req, reply);
    }
  };

  typedFastify.patch(
    '/settings',
    {
      preHandler: enforceAdminForSensitiveSettings,
      schema: {
        summary: 'Update client settings',
        description: 'Update torrent client settings.',
        tags: ['Client'],
        security: [{User: []}],
        body: setClientSettingsSchema,
        response: {
          200: z.void(),
        },
      },
    },
    async (req: FastifyRequest<{Body: SetClientSettingsOptions}>) => {
      const authedContext = getRequiredAuthContext(req);
      return authedContext.services.clientGatewayService.setClientSettings(req.body);
    },
  );
};

export default clientRoutes;
