import ConvertURL from "./ConvertURL";
import DefaultPagePriority from "./DefaultPagePriority";
import FileAccess from "./FileAccess";
import HSTS from "./HSTS";
import HttpFwd from "./HttpFwd";
import Indexing from "./Indexing";
import MimeType from "./MimeType";
import PartialContent from "./PartialContent";
import RelativePathProtect from "./RelativePathProtections";
import SanitizeURL from "./SanitizeURL";
import Headers from "./Headers";
import Fallbacks from "./Fallbacks";
import HttpUpgrade from "./HttpUpgrade";
import RateLimit from "./RateLimit";
import ValidateUrl from "./ValidateUrl";
import { HalogenModuleOpts } from "../halogenModule";
import BrotliBlock from "./BrotliBlock";
import CGI from "./CGI";

export const NATIVE_MODULES = [
	BrotliBlock,
	HttpUpgrade,
	RateLimit,
	ValidateUrl,
	ConvertURL,
	DefaultPagePriority,
	FileAccess,
	HSTS,
	HttpFwd,
	Indexing,
	MimeType,
	PartialContent,
	RelativePathProtect,
	SanitizeURL,
	Headers,
	Fallbacks,
	CGI
] as Array<HalogenModuleOpts>;
