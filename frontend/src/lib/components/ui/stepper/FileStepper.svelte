<script lang="ts">
  import { cn } from '$lib/utils';
  import Check from 'lucide-svelte/icons/check';
  import X from 'lucide-svelte/icons/x';
  import Clock from 'lucide-svelte/icons/clock';
  import Upload from 'lucide-svelte/icons/upload';
  import FileText from 'lucide-svelte/icons/file-text';
  import Eye from 'lucide-svelte/icons/eye';
  import Cog from 'lucide-svelte/icons/cog';
  import CheckCircle from 'lucide-svelte/icons/check-circle';
  import AlertCircle from 'lucide-svelte/icons/alert-circle';
  import RefreshCw from 'lucide-svelte/icons/refresh-cw';

  export let status: string = 'PENDING';
  export let size: 'sm' | 'md' | 'lg' = 'md';
  export let vertical: boolean = false;

  interface Step {
    key: string;
    label: string;
    description: string;
    icon: any;
  }

  const steps: Step[] = [
    {
      key: 'PENDING',
      label: 'Uploaded',
      description: 'File uploaded successfully',
      icon: Upload
    },
    {
      key: 'IN_PROGRESS',
      label: 'Processing',
      description: 'Docling processing (OCR, table extraction)',
      icon: RefreshCw
    },
    {
      key: 'UNDER_REVIEW',
      label: 'Under Review',
      description: 'Ready for review with AI suggestions',
      icon: Eye
    },
    {
      key: 'POST_REVIEW_PROCESSING',
      label: 'Final Processing',
      description: 'Vectorization, table mapping, training',
      icon: Cog
    },
    {
      key: 'COMPLETED',
      label: 'Completed',
      description: 'All processing complete',
      icon: CheckCircle
    }
  ];

  // Get the current step index
  $: currentStepIndex = steps.findIndex(step => step.key === status);
  $: failedStatus = status === 'FAILED' || status === 'POST_REVIEW_PROCESSING_FAILED';
  $: failedStepIndex = status === 'FAILED' ? 1 : status === 'POST_REVIEW_PROCESSING_FAILED' ? 3 : -1;

  function getStepStatus(stepIndex: number) {
    if (failedStatus && stepIndex === failedStepIndex) {
      return 'error';
    }
    if (failedStatus && stepIndex > failedStepIndex) {
      return 'inactive';
    }
    if (stepIndex < currentStepIndex) {
      return 'completed';
    }
    if (stepIndex === currentStepIndex) {
      return 'current';
    }
    return 'inactive';
  }

  function getStepIcon(step: Step, stepIndex: number) {
    const stepStatus = getStepStatus(stepIndex);
    
    switch (stepStatus) {
      case 'completed':
        return Check;
      case 'error':
        return X;
      case 'current':
        if (step.key === 'IN_PROGRESS') {
          return RefreshCw;
        }
        return step.icon;
      default:
        return step.icon;
    }
  }

  const sizeClasses = {
    sm: {
      container: 'text-xs',
      icon: 'w-4 h-4',
      step: 'w-6 h-6',
      line: 'h-0.5'
    },
    md: {
      container: 'text-sm',
      icon: 'w-5 h-5',
      step: 'w-8 h-8',
      line: 'h-0.5'
    },
    lg: {
      container: 'text-base',
      icon: 'w-6 h-6',
      step: 'w-10 h-10',
      line: 'h-1'
    }
  };

  $: classes = sizeClasses[size];
</script>

<div class={cn(
  "flex items-center",
  vertical ? "flex-col space-y-4" : "space-x-2 sm:space-x-4",
  classes.container
)}>
  {#each steps as step, index}
    {@const stepStatus = getStepStatus(index)}
    {@const StepIcon = getStepIcon(step, index)}
    
    <div class={cn(
      "flex items-center",
      vertical ? "flex-col space-y-2 text-center" : "space-x-2"
    )}>
      <!-- Step Circle -->
      <div class={cn(
        "flex items-center justify-center rounded-full border-2 transition-all duration-200",
        classes.step,
        {
          'bg-green-100 border-green-500 text-green-700 dark:bg-green-900 dark:border-green-400 dark:text-green-300': stepStatus === 'completed',
          'bg-red-100 border-red-500 text-red-700 dark:bg-red-900 dark:border-red-400 dark:text-red-300': stepStatus === 'error',
          'bg-blue-100 border-blue-500 text-blue-700 dark:bg-blue-900 dark:border-blue-400 dark:text-blue-300': stepStatus === 'current',
          'bg-gray-100 border-gray-300 text-gray-400 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-500': stepStatus === 'inactive'
        }
      )}>
        <svelte:component 
          this={StepIcon} 
          class={cn(
            classes.icon,
            {
              'animate-spin': stepStatus === 'current' && step.key === 'IN_PROGRESS'
            }
          )} 
        />
      </div>

      <!-- Step Label & Description -->
      {#if !vertical || size !== 'sm'}
        <div class={cn(
          vertical ? "text-center" : "flex-1 min-w-0"
        )}>
          <div class={cn(
            "font-medium",
            {
              'text-green-700 dark:text-green-300': stepStatus === 'completed',
              'text-red-700 dark:text-red-300': stepStatus === 'error',
              'text-blue-700 dark:text-blue-300': stepStatus === 'current',
              'text-gray-500 dark:text-gray-400': stepStatus === 'inactive'
            }
          )}>
            {step.label}
          </div>
          {#if size !== 'sm'}
            <div class={cn(
              "text-xs mt-0.5",
              {
                'text-green-600 dark:text-green-400': stepStatus === 'completed',
                'text-red-600 dark:text-red-400': stepStatus === 'error',
                'text-blue-600 dark:text-blue-400': stepStatus === 'current',
                'text-gray-400 dark:text-gray-500': stepStatus === 'inactive'
              }
            )}>
              {step.description}
            </div>
          {/if}
        </div>
      {/if}
    </div>

    <!-- Connector Line -->
    {#if index < steps.length - 1}
      <div class={cn(
        "flex-shrink-0 transition-colors duration-200",
        vertical ? "w-0.5 h-8" : `flex-1 ${classes.line}`,
        {
          'bg-green-500 dark:bg-green-400': index < currentStepIndex && !failedStatus,
          'bg-red-500 dark:bg-red-400': failedStatus && index >= failedStepIndex - 1,
          'bg-gray-300 dark:bg-gray-600': index >= currentStepIndex || (failedStatus && index < failedStepIndex - 1)
        }
      )}>
      </div>
    {/if}
  {/each}
</div>

{#if failedStatus}
  <div class="mt-3 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
    <div class="flex items-center space-x-2">
      <AlertCircle class="w-4 h-4 text-red-600 dark:text-red-400" />
      <span class="text-sm text-red-700 dark:text-red-300 font-medium">
        {status === 'FAILED' ? 'Processing Failed' : 'Final Processing Failed'}
      </span>
    </div>
    <p class="text-xs text-red-600 dark:text-red-400 mt-1">
      {status === 'FAILED' 
        ? 'File processing encountered an error during document processing'
        : 'File processing failed during final vectorization and indexing'}
    </p>
  </div>
{/if}
