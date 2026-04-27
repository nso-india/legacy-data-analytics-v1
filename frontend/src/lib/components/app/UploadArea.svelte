<script lang="ts">
  import { Button } from "$lib/components/ui/button/index.js";
  import * as Card from "$lib/components/ui/card/index.js";
  import { createEventDispatcher } from 'svelte';
  import { toast } from 'svelte-sonner';

  const dispatch = createEventDispatcher();

  // Allowed extensions - must match backend
  const ALLOWED_EXTENSIONS = ['pdf', 'xlsx', 'xls', 'csv', 'png', 'jpg', 'jpeg', 'tif', 'tiff', 'docx', 'doc', 'txt'];
  
  // Dangerous extensions that should never appear anywhere in filename
  const DANGEROUS_EXTENSIONS = [
    'exe', 'bat', 'cmd', 'com', 'pif', 'scr', 'vbs', 'js', 'jar',
    'sh', 'bash', 'zsh', 'php', 'php3', 'php4', 'php5', 'phtml',
    'asp', 'aspx', 'jsp', 'jspx', 'py', 'pyc', 'rb', 'pl', 'cgi',
    'dll', 'so', 'dylib', 'app', 'deb', 'rpm', 'dmg', 'pkg', 'iso'
  ];

  function validateFile(file: File): { valid: boolean; error?: string } {
    const fileName = file.name;
    
    if (!fileName.includes('.')) {
      return { valid: false, error: 'File must have an extension' };
    }

    // Check final extension
    const finalExt = fileName.split('.').pop()?.toLowerCase();
    if (!finalExt || !ALLOWED_EXTENSIONS.includes(finalExt)) {
      return { 
        valid: false, 
        error: `Invalid file type ".${finalExt}". Allowed: ${ALLOWED_EXTENSIONS.join(', ')}` 
      };
    }

    // Check for double extensions (e.g., file.php.pdf)
    const parts = fileName.split('.');
    if (parts.length > 2) {
      // Check all intermediate parts
      for (let i = 1; i < parts.length - 1; i++) {
        const part = parts[i].toLowerCase();
        if (DANGEROUS_EXTENSIONS.includes(part)) {
          return { 
            valid: false, 
            error: `Double extension detected! ".${part}" is not allowed in filename. Please rename your file.` 
          };
        }
      }
    }

    return { valid: true };
  }

  function validateFiles(files: File[]): File[] {
    const validFiles: File[] = [];
    
    for (const file of files) {
      const validation = validateFile(file);
      if (validation.valid) {
        validFiles.push(file);
      } else {
        toast.error(`${file.name}: ${validation.error}`);
      }
    }
    
    return validFiles;
  }

  function handleUpload() {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.multiple = true;
    // Keep accept list in sync with server allow-list
    fileInput.accept = '.pdf,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.tif,.tiff,.docx,.doc,.txt';
    fileInput.onchange = (event) => {
      const files = (event.target as HTMLInputElement)?.files;
      if (files && files.length > 0) {
        const validFiles = validateFiles(Array.from(files));
        if (validFiles.length > 0) {
          dispatch('upload', { files: validFiles });
        }
      }
    };
    fileInput.click();
  }

  function handleButtonClick(event: Event) {
    event.stopPropagation();
    handleUpload();
  }

  function handleDrop(event: CustomEvent) {
    const dragEvent = event as any as DragEvent;
    dragEvent.preventDefault();
    const files = dragEvent.dataTransfer?.files;
    if (files && files.length > 0) {
      const validFiles = validateFiles(Array.from(files));
      if (validFiles.length > 0) {
        dispatch('upload', { files: validFiles });
      }
    }
  }

  function handleDragOver(event: CustomEvent) {
    const dragEvent = event as any as DragEvent;
    dragEvent.preventDefault();
  }

  function handleKeyDown(event: CustomEvent) {
    const keyEvent = event as any as KeyboardEvent;
    if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
      keyEvent.preventDefault();
      handleUpload();
    }
  }
</script>

<Card.Root class="mb-6">
  <Card.Content 
    class="flex flex-col items-center justify-center py-10 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 transition-colors"
    ondrop={handleDrop}
    ondragover={handleDragOver}
    onclick={handleUpload}
    role="button"
    tabindex={0}
    onkeydown={handleKeyDown}
  >
    <p class="text-center mb-1">Drag and Drop, Upload a file or a URL</p>
    <p class="text-xs text-muted-foreground">PDF, DOCX, DOC, PPTX, PPT, or TXT</p>
    <Button variant="outline" class="mt-4" onclick={handleButtonClick}>
      Upload File
    </Button>
  </Card.Content>
</Card.Root>