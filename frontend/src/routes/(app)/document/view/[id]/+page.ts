import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch }) => {
  const documentId = params.id;
  
  // You can add API calls here to load document metadata
  // For now, we'll just pass the ID to the component
  return {
    documentId
  };
};