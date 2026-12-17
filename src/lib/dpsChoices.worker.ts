import { alternative, type Restrictions } from './dpsChoices';
import type { CandidateOptions } from './scoring';

self.onmessage = ({ data }: MessageEvent<{ options: CandidateOptions; limits: Restrictions }>) => {
	try {
		self.postMessage({ result: alternative(data.options, data.limits) });
	} catch (error) {
		self.postMessage({ error: String(error) });
	}
};
