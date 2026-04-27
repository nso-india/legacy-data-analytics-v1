<script lang="ts">
  import { cn } from '$lib/utils';
  import { fly } from 'svelte/transition';
  import CheckCircle from 'lucide-svelte/icons/check-circle';

  export let status: string = 'PENDING';
  export let size: 'sm' | 'md' | 'lg' = 'md';

  interface Step {
    key: string;
    text: string;
  }

  const allSteps: Step[] = [
    { key: 'PENDING', text: 'File uploaded successfully' },
    { key: 'IN_PROGRESS', text: 'Processing document with OCR and extraction' },
    { key: 'UNDER_REVIEW', text: 'Ready for review with AI suggestions' },
    { key: 'POST_REVIEW_PROCESSING', text: 'Finalizing vectorization and training' },
    { key: 'COMPLETED', text: 'Processing completed successfully' }
  ];

  // Get the current step value (index)
  $: currentValue = Math.max(0, allSteps.findIndex(step => step.key === status));
  $: failedStatus = status === 'FAILED' || status === 'POST_REVIEW_PROCESSING_FAILED';

  // Show only 3 steps: previous, current, next
  $: visibleSteps = (() => {
    const steps = [];
    
    // Previous step
    if (currentValue > 0) {
      steps.push({ ...allSteps[currentValue - 1], index: currentValue - 1, state: 'previous' });
    }
    
    // Current step
    if (currentValue < allSteps.length) {
      const state = failedStatus ? 'failed' : 'current';
      steps.push({ ...allSteps[currentValue], index: currentValue, state });
    }
    
    // Next step
    if (currentValue < allSteps.length - 1) {
      steps.push({ ...allSteps[currentValue + 1], index: currentValue + 1, state: 'next' });
    }
    
    return steps;
  })();

  const sizeClasses = {
    sm: {
      container: 'text-sm max-w-sm',
      icon: 'w-5 h-5',
      spacing: 'gap-2 mb-3'
    },
    md: {
      container: 'text-base max-w-md',
      icon: 'w-6 h-6',
      spacing: 'gap-3 mb-4'
    },
    lg: {
      container: 'text-lg max-w-lg',
      icon: 'w-7 h-7',
      spacing: 'gap-3 mb-5'
    }
  };
</script>

<div class="flex relative justify-start {sizeClasses[size].container} mx-auto flex-col">
  {#each visibleSteps as step, index (step.index)}
    {@const opacity = step.state === 'current' ? 1 : step.state === 'previous' ? 0.6 : 0.4}
    
    <div 
      class="text-left flex {sizeClasses[size].spacing}"
      style="opacity: {opacity};"
      in:fly={{ y: 10, duration: 300, delay: index * 100 }}
    >
      <div>
        <CheckCircle class="{sizeClasses[size].icon} text-black dark:text-white" />
      </div>
      
      <span class={cn(
        "transition-colors duration-300 text-black dark:text-white",
        step.state === 'current' ? "font-medium" : ""
      )}>
        {step.text}
      </span>
    </div>
  {/each}
</div>
