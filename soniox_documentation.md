**Soniox:**

### **1\. Cost of Input Audio Tokens**

* **Rate:** $2.00 per 1M tokens

* **Usage:** 1 hour of audio ≈ **30,000 tokens**

* **Cost per hour:**

✅ **$0.06/hour** for input audio processing.

### **2\. Cost of Output Text Tokens**

* **Rate:** $4.00 per 1M tokens

* **Usage:** 1 hour of speech → \~15,000 text tokens 

* **Cost per hour:**

✅ **$0.06/hour** for text output.

### **3\. Total Cost Per Hour of Audio-to-Text (Inc Translation)**

0.06+0.06 \= $0.12 per hour        (1 character \= 0.3 tokens)

**Whisper STT** :

 $0.006 / min \= $0.36/hour

**Assembly AI TTS:**

	$0.15/hour

**Summary step tokens:**

* **Input tokens:** 15,000 (full transcript fed in)

* **Output tokens:** \~2,000 (summary text)

| Model | Input Rate | Output Rate | Cost/hour |
| :---- | :---- | :---- | :---- |
| **GPT-4.1 Full** | $2.00 | $8.00 | 0.03+0.016=**0.046** |
| **GPT-4.1 Mini** | $0.40 | $1.60 | 0.006+0.0032=**0.0092** |
| **GPT-4.1 Nano** | $0.10 | $0.40 | 0.0015+0.0008=**0.0023** |
| **GPT-4o-mini** | $0.15 | $0.60 | 0.00225 \+ 0.00036=**$0.00276** |
| **Grok-4** | $3.00 | $15.00 | 0.045+0.03=**0.075** |
| **Grok-3** | $3.00 | $15.00 | 0.045+0.03=**0.075** |
| **Grok-3 Mini** | $0.30 | $0.50 | 0.0045+0.001=**0.0055** |
| **Gemini 2.5 Pro** | $1.25 | $10.00 | 0.01875+0.02=**0.03875** |
| **Gemini 2.5 Flash** | $0.30 | $2.50 | 0.0045+0.005=**0.0095** |
|  |  |  |  |

### **ElevenLabs TTS Cost**

Rate \= $0.099 per 1,000 characters

Cost=4,500 / 1,000× 0.099 \= 0.4455

✅ **Cost:** **\~$0.45** to convert 15,000 tokens of text to speech.

**OpenAI TTS**

✅ **Cost:** **\~$0.0675** to convert 15,000 tokens of text to speech. 

**Latency:**

Soniox STT \+ Translation: 150-200 ms avg

OpenAI TTS1 : first audio: 175-200 ms , subsequent audio chunks: 40 ms