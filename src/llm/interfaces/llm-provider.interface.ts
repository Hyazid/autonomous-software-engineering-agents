export interface LlmMessage{
    role: 'system' | 'user' | 'assistant';
    content: string;
}
export interface StructuredLlmRequest {
    messages: LlmMessage[];
    schema: Record<string, any>;
    temperature?: number;
}
export interface LlmProvider{
    generateStructured(request: StructuredLlmRequest,): Promise<any>;
}
export const LLM_PROVIDER = Symbol('LLM_PROVIDER');