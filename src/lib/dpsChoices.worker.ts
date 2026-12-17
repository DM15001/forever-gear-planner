import { automaticChoices, alternative, type Restrictions } from './dpsChoices';
import type { CandidateOptions } from './scoring';

self.onmessage = ({ data }: MessageEvent<{ automatic?: boolean; options: CandidateOptions; limits: Restrictions }>) => {
	try {
		self.postMessage({ result: data.automatic ? automaticChoices(data.options) : alternative(data.options, data.limits) });
	} catch (error) {
		self.postMessage({ error: String(error) });
	}
};
