import { defineConfig } from 'orval';

export default defineConfig({
  storyworld: {
    input: './openapi.json',
    output: {
      target: './src/generated/storyworld.ts',
      client: 'react-query',
      mode: 'single',
      clean: true,
      override: {
        mutator: {
          path: './src/http-client.ts',
          name: 'httpClient',
        },
      },
    },
  },
});
