/* PICTURE CLUES (owner note 2026-12-06, "Spelling Stars - Picture clue quiz").
   Keyed by week index (0-based, the index into SETS in app.js), then by word. Each clue is a
   short question for a 6-7-year-old whose answer is that word; it never contains the word
   NOR any other answer of the same week (the week is shuffled; tools/test-clues.js enforces it).
   Each has a picture at assets/clues/<word>.webp that supports the clue without showing the
   written answer, and the question read aloud at assets/audio/clue/<word>.m4a in the US
   voice. The same words play from assets/voice/v1218-clues-uk/ or v1218-clues-au/ when
   accentFor() has chosen that accent for the word. (tools/build-clue-audio.py reads THIS
   file -- keep it one JSON object after the "=").
   A week with no entry here simply has no Picture clue step. */
window.CLUES={
 "0": {
  "red": "A ripe strawberry is this colour. What colour is it?",
  "blue": "Look up at the sky on a sunny day. What colour is it?",
  "pink": "A flamingo has soft feathers of this colour. What colour is it?",
  "yellow": "A ripe banana is this colour. What colour is it?",
  "green": "Grass and leaves are this colour. What colour are they?"
 },
 "1": {
  "sunday": "The star is on Monday. What day comes just before Monday?",
  "monday": "The little sun is on Sunday. What day comes after Sunday?",
  "tuesday": "The star is on Monday. What day comes after Monday?",
  "wednesday": "The star is on Tuesday. What day comes after Tuesday?",
  "friday": "The star is on Thursday. What day comes after Thursday?"
 },
 "2": {
  "cap": "You wear it on your head, and its peak keeps the sun out of your eyes. What is it?",
  "belt": "It goes around your waist and has a buckle. What is it?",
  "tshirt": "It is soft, with short sleeves and no buttons. You pull it over your head. What is it?",
  "shirt": "It has a collar, long sleeves and a row of buttons down the front. What is it?",
  "skirt": "It hangs from your waist and swirls when you twirl. It has no legs. What is it?"
 },
 "3": {
  "dress": "It goes from your shoulders to your knees in one piece, and it twirls at a party. What is it?",
  "blouse": "It is a pretty top with puffy sleeves and a bow at the neck. What is it?",
  "pants": "They cover both your legs, from your waist down to your ankles. What are they?",
  "shoes": "You wear them on your feet to walk outside, and they have laces. What are they?",
  "socks": "You pull these soft things onto your feet first, then your sneakers go on. What are they?"
 },
 "4": {
  "big": "An elephant is very large. What is another word for large?",
  "small": "An ant is very little. What is another word for little?",
  "happy": "You are smiling and laughing. How do you feel?",
  "sad": "A tear rolls down your cheek and your smile is gone. How do you feel?",
  "new": "Nobody has played with this toy yet. It is not old. It is …?"
 },
 "5": {
  "box": "It is made of cardboard, and its flaps fold shut on top. What is it?",
  "vase": "We fill this glass pot with water and stand green stems in it. What is it called?",
  "basket": "We carry a picnic in it. It is woven and has a handle. What is it?",
  "flower": "What has soft petals on a green stem and smells sweet?",
  "balloon": "What do you fill with air so it floats on a string?"
 },
 "6": {
  "in": "Look at the cat and the open box. Where is the cat?",
  "on": "Look at the cat and the closed box. Where is the cat?",
  "under": "Look at the cat and the table. Where is the cat?",
  "tree": "It has a thick brown trunk and a big round top of green leaves. What is it?",
  "picture": "It hangs up high, with a wooden frame around a sunny meadow. What is it?"
 },
 "7": {
  "school": "Children with bags walk to this big building with a bell and a slide. What is it?",
  "bank": "People keep their money safe inside this building with a big gold coin on it. What place is it?",
  "temple": "This building has a tall roof in many orange layers with golden tips. What is it?",
  "house": "A parent and a child wave from the yellow door of this little building. What is it?",
  "market": "Fruit sits in baskets under a roof, and a seller stands behind it. What place is it?"
 },
 "8": {
  "boat": "It is small and wooden, with a long tail and a motor, on the river. What is it?",
  "train": "An engine pulls two colourful wagons along a railway track. What is it?",
  "bus": "It is long and yellow, with a row of big windows and two black wheels. What is it?",
  "ship": "It is huge, with many decks and a tall funnel, sailing on the deep sea. What is it?",
  "plane": "It has two wings and a tail, and it flies up in the sky. What is it?"
 },
 "9": {
  "singer": "This person holds a microphone up to an open mouth and makes music. Who is it?",
  "doctor": "This person in a white coat listens to a teddy bear's chest. Who is it?",
  "nurse": "This person in a blue uniform and white cap wraps a bandage on a teddy. Who is it?",
  "farmer": "This person in a straw hat holds a basket of carrots from the garden. Who is it?",
  "teacher": "This person points at a blank board while children sit and listen. Who is it?"
 },
 "10": {
  "cook": "This person wears a tall white hat and stirs food in a pan. Who is it?",
  "pilot": "This person in a blue cap and headset waves from the front of an aeroplane. Who is it?",
  "postman": "This person in a blue cap carries a bag full of white envelopes. Who is it?",
  "policeman": "This person in a dark blue uniform and cap holds a whistle. Who is it?",
  "soldier": "This person wears a green uniform, tall boots, and a round helmet. Who is it?"
 },
 "11": {
  "orange": "This round fruit has a bumpy peel and a little green leaf on top. What fruit is it?",
  "apple": "This shiny red fruit is round, with a short stem and one green leaf. What is it?",
  "banana": "This long yellow fruit bends in a curve and has a brown tip. What is it?",
  "mango": "This sweet golden fruit has a red blush, and we eat it with sticky rice. What is it?",
  "papaya": "This fruit is cut in two, showing bright flesh and a row of black seeds. What is it?"
 }
};
