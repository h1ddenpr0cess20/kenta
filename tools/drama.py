"""Chatterbox Q4 takes conditioned on the same synthetic cast as render.py."""
from functools import cache
import time
from tokenizers import Tokenizer
from render import lines, models, np, opts, ort, out, synth, encode

root = models/'model'
tokenizer = Tokenizer.from_file(str(root/'tokenizer.json'))

def session(name):
    return ort.InferenceSession(str(root/'onnx'/f'{name}.onnx'), opts)

start = time.monotonic()
embed = session('embed_tokens')
encoder = session('speech_encoder')
lm = session('language_model_q4')
decoder = session('conditional_decoder')
print('Loaded', time.monotonic()-start, flush=True)

@cache
def reference(role):
    # Give the encoder a few seconds of clean speech without music or effects.
    samples = synth(dict(say=role, chapter='prologue', text=
        'Come and sit down by the gate. I want to tell you something about this place.'))
    return encoder.run(None, {'audio_values':samples.reshape(1,-1)})

def take(role, text, emotion):
    conditioning, prompt, speaker, features = reference(role)
    ids = np.array([tokenizer.encode(text).ids], dtype=np.int64)
    positions = np.where(ids >= 6561, 0, np.arange(ids.size)[None,:]-1)
    past = {i.name:np.empty((1,16,0,64),np.float32) for i in lm.get_inputs()[2:]}
    generated = [6561]
    length = conditioning.shape[1] + ids.size
    for step in range(300):
        embeddings, = embed.run(None, dict(input_ids=ids, position_ids=positions,
                                           exaggeration=np.array([emotion],np.float32)))
        if not step:
            embeddings = np.concatenate([conditioning, embeddings], axis=1)
        logits, *state = lm.run(None, dict(inputs_embeds=embeddings,
            attention_mask=np.ones((1,length+step),np.int64), **past))
        scores = logits[0,-1]
        previous = scores[generated]
        scores[generated] = np.where(previous < 0, previous*1.2, previous/1.2)
        token = int(scores.argmax())
        if token == 6562:
            break
        generated.append(token)
        ids = np.array([[token]],np.int64)
        positions = np.array([[step+1]],np.int64)
        past = dict(zip(past,state,strict=True))
    else:
        raise ValueError('Unfinished line: '+text)
    tokens = np.concatenate([prompt,np.array([generated[1:]],np.int64)],axis=1)
    return decoder.run(None, dict(speech_tokens=tokens, speaker_embeddings=speaker,
                                  speaker_features=features))[0].flatten()

# Text-specific directions, from restrained to urgent. Yells default to .85.
directions = {
    "You don't know my reason.": .73,
    "You... little... Tetsu! Don't just stand there! Get him!": .82,
    "Okay. Okay! You win, you win.": .77,
    "You want to do a dojo-breaking? Nobody does that anymore!": .72,
    "No more blades. Not mine. Not yours. Not ever.": .65,
    "Get up. The reason. Now.": .75,
    "Thirty-one years. And I still had it in me.": .36,
}

if __name__ == '__main__':
    for line in lines:
        intensity = directions.get(line['text'], .85 if line.get('yell') else None)
        if intensity is None: continue
        path = out/(line['id']+'.mp3')
        audio = take(line['say'], line['text'], intensity)
        encode(audio, path)
        print(line['text'],len(audio)/24000,time.monotonic()-start,flush=True)
