<script lang="ts">
	export let fact: string = '';
	
	const mospiFacts = [
		"MOSPI was formed in 1999 after the merger of the Department of Statistics and DPI.",
		"The NSSO under MOSPI conducts the world's largest sample surveys.",
		"India's monthly CPI data is a core responsibility of MOSPI's central office.",
		"The Periodic Labour Force Survey (PLFS) is managed by this Ministry.",
		"MOSPI's Economic Census covers over 58 million establishments across India.",
		"The National Sample Survey Office under MOSPI was established in 1950.",
		"MOSPI maintains the Index of Industrial Production (IIP) tracking factory output."
	];
	
	// Use provided fact or pick a random one
	const displayFact = fact || mospiFacts[Math.floor(Math.random() * mospiFacts.length)];
</script>

<div class="fixed inset-0 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md z-60 flex items-center justify-center">
	<div class="max-w-md text-center">
		<div class="w-12 h-12 border-4 border-blue-600 dark:border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-8"></div>
		<h4 class="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-widest mb-2">MOSPI Fact</h4>
		<p class="text-lg font-medium text-slate-700 dark:text-slate-300 italic px-6">{displayFact}</p>
	</div>
</div>
