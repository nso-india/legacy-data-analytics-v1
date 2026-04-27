<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  
  interface Props {
    value?: string[];
    type?: 'single' | 'multiple';
    class?: string;
  }
  
  let { 
    value = $bindable([]), 
    type = 'multiple', 
    class: className,
    children 
  }: Props = $props();
  
  const dispatch = createEventDispatcher();
  
  function toggle(itemValue: string) {
    if (type === 'single') {
      value = value.includes(itemValue) ? [] : [itemValue];
    } else {
      if (value.includes(itemValue)) {
        value = value.filter(v => v !== itemValue);
      } else {
        value = [...value, itemValue];
      }
    }
    dispatch('valuechange', value);
  }
  
  export { toggle };
</script>

<div class={className}>
  {@render children?.({ toggle, value })}
</div>
