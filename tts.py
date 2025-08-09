import asyncio
from openai import AsyncOpenAI

# Using pyaudio for low-latency streaming
async def stream_and_play_pyaudio():
    import pyaudio
    import wave
    import io
    import time
    
    client = AsyncOpenAI(api_key="your-api-key")
    
    # Initialize PyAudio
    p = pyaudio.PyAudio()
    
    # Open stream for playback
    stream = p.open(
        format=pyaudio.paInt16,
        channels=1,
        rate=24000,  # OpenAI TTS sample rate
        output=True,
        frames_per_buffer=1024
    )
    
    try:
        start_time = time.time()
        chunk_count = 0
        total_latency = 0
        
        print("Starting TTS streaming with latency measurement...")
        
        async with client.audio.speech.with_streaming_response.create(
            model="tts-1",
            voice="alloy",
            input="have you ever wondered what it really means when we talk about artificial intelligence becoming as smart as humans or even outsmarting us this idea called artificial general intelligence can seem complex and daunting it's easy to get lost in the jargon the scientific complexities and the various debates about the implications of such an advanced AI you might be wondering if it's even possible to understand AGI without a PhD in computer science but don't worry in this video we're going to break down the concept of AGI its potential the challenges in developing it and its implications in a way that is easy to grasp whether you're a seasoned AI Enthusiast or a curious beginner let's get started what exactly is Agi think of it as creating software or a machine that can do anything a human can do from problem solving to adapting to new situations AGI represents the Pinnacle of AI going ",
            response_format="pcm"
        ) as response:
            
            async for chunk in response.iter_bytes(chunk_size=1024):
                chunk_start = time.time()
                
                # Write directly to audio stream for immediate playback
                stream.write(chunk)
                
                chunk_end = time.time()
                chunk_latency = (chunk_end - chunk_start) * 1000  # Convert to milliseconds
                total_latency += chunk_latency
                chunk_count += 1
                
                print(f"Chunk {chunk_count}: {chunk_latency:.2f}ms latency")
                
        end_time = time.time()
        total_time = (end_time - start_time) * 1000
        avg_latency = total_latency / chunk_count if chunk_count > 0 else 0
        
        print(f"\n=== Latency Summary ===")
        print(f"Total chunks processed: {chunk_count}")
        print(f"Total time: {total_time:.2f}ms")
        print(f"Average chunk latency: {avg_latency:.2f}ms")
        print(f"Total latency: {total_latency:.2f}ms")
                
    finally:
        stream.stop_stream()
        stream.close()
        p.terminate()

# Run the example
if __name__ == "__main__":
    # Choose one of the methods:
    # asyncio.run(stream_and_play_builtin())    # Recommended - simplest
    # asyncio.run(stream_and_play_pygame())   # More control
    asyncio.run(stream_and_play_pyaudio())  # Lowest latency
