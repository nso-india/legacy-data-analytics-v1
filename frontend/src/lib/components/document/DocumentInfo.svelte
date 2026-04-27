<script lang="ts">
  import * as Card from '$lib/components/ui/card/index.js';
  import { Badge } from '$lib/components/ui/badge/index.js';
  import { Separator } from '$lib/components/ui/separator/index.js';
  import FileText from 'lucide-svelte/icons/file-text';

  export let doclingData: any = null;
  export let selectedPage: number = 1;
  export let totalPages: number = 0;
</script>

<Card.Root class="border-0 shadow-sm">
  <Card.Content class="p-4">
    <div class="flex items-start justify-between">
      <div class="flex items-start gap-3">
        <div class="p-2 bg-primary/10 rounded-lg">
          <FileText class="h-5 w-5 text-primary" />
        </div>
        
        <div class="space-y-1">
          <h2 class="text-lg font-semibold">
            {doclingData?.origin?.filename || 'Document'}
          </h2>
          
          <p class="text-sm text-muted-foreground">
            Page {selectedPage} of {totalPages}
          </p>
          
          <div class="flex flex-wrap gap-2 mt-2">
            {#if doclingData?.schema_name}
              <Badge variant="secondary" class="text-xs">
                Schema: {doclingData.schema_name}
              </Badge>
            {/if}
            
            {#if doclingData?.version}
              <Badge variant="outline" class="text-xs">
                v{doclingData.version}
              </Badge>
            {/if}
            
            {#if doclingData?.origin?.mimetype}
              <Badge variant="outline" class="text-xs">
                {doclingData.origin.mimetype}
              </Badge>
            {/if}
          </div>
        </div>
      </div>
      
      <div class="text-right">
        <Badge class="bg-primary">
          {totalPages} {totalPages === 1 ? 'page' : 'pages'}
        </Badge>
      </div>
    </div>
  </Card.Content>
</Card.Root>