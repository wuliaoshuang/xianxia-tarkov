import { SYSTEM_INSTRUCTION, STATE_DELIMITER } from '../constants';
import { StreamResponse, AIStateUpdate } from '../types';

const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";

interface DeepSeekMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

let history: DeepSeekMessage[] = [];
let currentApiKey: string = "";
let pendingSystemEvents: string[] = [];

export const setApiKey = (key: string) => {
  currentApiKey = key;
};

export const hasApiKey = () => {
  return !!currentApiKey;
};

export const recordSystemEvent = (event: string) => {
  pendingSystemEvents.push(event);
};

// Helper to handle streaming request
const streamRequest = async (
  messages: DeepSeekMessage[], 
  onStreamUpdate: (text: string) => void
): Promise<StreamResponse> => {
  
  if (!currentApiKey) throw new Error("API Key 未设置");

  const response = await fetch(DEEPSEEK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${currentApiKey}`
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: messages,
      temperature: 1.2, // Higher temperature for more creative storytelling
      stream: true, // ENABLE STREAMING
      max_tokens: 2000
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`DeepSeek API Error: ${response.status} - ${err}`);
  }

  if (!response.body) throw new Error("ReadableStream not supported in this browser.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let fullContent = "";
  let narrativeContent = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            if (dataStr === '[DONE]') continue;
            
            try {
                const data = JSON.parse(dataStr);
                const content = data.choices[0]?.delta?.content || "";
                fullContent += content;

                // We only stream the narrative part to the user, stopping visual update if we hit the delimiter
                if (!fullContent.includes(STATE_DELIMITER)) {
                    narrativeContent += content;
                    onStreamUpdate(narrativeContent);
                } else {
                    // If we just crossed the delimiter, ensure we show all text up to it
                    const parts = fullContent.split(STATE_DELIMITER);
                    if (parts[0].length > narrativeContent.length) {
                         narrativeContent = parts[0];
                         onStreamUpdate(narrativeContent);
                    }
                }
            } catch (e) {
                console.warn("Stream parse error", e);
            }
        }
      }
    }
  } catch (error) {
      console.error("Stream reading error:", error);
      throw error;
  } finally {
      reader.releaseLock();
  }

  // Final parsing
  const parts = fullContent.split(STATE_DELIMITER);
  const narrative = parts[0].trim();
  let jsonString = parts.length > 1 ? parts[1].trim() : "{}";
  
  // Clean up potential markdown code blocks in the JSON part if the AI forgot instructions
  jsonString = jsonString.replace(/```json/g, '').replace(/```/g, '').trim();

  let state: AIStateUpdate;
  try {
      state = JSON.parse(jsonString);
  } catch (e) {
      console.error("Failed to parse JSON state:", jsonString);
      // Fallback state
      state = {
          hp_change: 0,
          qi_change: 0,
          is_extraction_available: false,
          is_dead: false,
          suggested_actions: ["继续探索", "原地修整"],
          environment_status: "Mysterious"
      };
  }

  return {
      fullText: fullContent,
      narrative: narrative,
      state: state
  };
};

export const startNewGameSession = async (
    mapName: string, 
    playerStateContext: string,
    onStreamUpdate: (text: string) => void
): Promise<StreamResponse> => {
  
  // Reset history
  history = [
    { role: 'system', content: SYSTEM_INSTRUCTION }
  ];
  pendingSystemEvents = [];

  const prompt = `玩家已进入地图: ${mapName}。
  当前玩家状态上下文: ${playerStateContext}。
  请严格按照“先剧情文本，后${STATE_DELIMITER}，最后JSON”的格式输出。
  请描述入口和周围环境，并开始游戏。`;

  history.push({ role: 'user', content: prompt });

  const result = await streamRequest(history, onStreamUpdate);
  
  // Save assistant response to history
  history.push({ role: 'assistant', content: result.fullText });
  
  return result;
};

export const sendPlayerAction = async (
    action: string, 
    playerStateContext: string,
    onStreamUpdate: (text: string) => void
): Promise<StreamResponse> => {
  
  let finalActionPrompt = action;
  
  // Inject pending events (like looting) into the prompt context
  if (pendingSystemEvents.length > 0) {
      finalActionPrompt = `(系统日志: ${pendingSystemEvents.join('; ')}) \n玩家行动: ${action}`;
      pendingSystemEvents = []; // Clear queue
  }

  const prompt = `${finalActionPrompt}。
  当前玩家状态上下文: ${playerStateContext}。
  请推演结果。不要忘记使用 ${STATE_DELIMITER} 分隔剧情和JSON数据。`;
  
  history.push({ role: 'user', content: prompt });
  
  const result = await streamRequest(history, onStreamUpdate);
  
  history.push({ role: 'assistant', content: result.fullText });

  return result;
};