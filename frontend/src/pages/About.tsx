import { BrainCircuit, Database, Lock, ShieldCheck } from 'lucide-react'

export function About() {
  return (
    <section className="page-section about-page">
      <div className="page-heading">
        <span className="eyebrow"><BrainCircuit size={15} /> About InkVision AI</span>
        <h1>One digit. One clear purpose.</h1>
        <p>A CodeAlpha Machine Learning internship project demonstrating a complete CNN workflow from training to a local API and frontend application.</p>
      </div>
      <div className="about-grid">
        <article>
          <Database />
          <h2>MNIST dataset</h2>
          <p>The model was trained on the official 60,000-image MNIST training set and evaluated on the separate 10,000-image test set.</p>
        </article>
        <article>
          <BrainCircuit />
          <h2>CNN recognition</h2>
          <p>Convolution, batch normalization, pooling, dense layers and softmax work together to recognize a single handwritten digit.</p>
        </article>
        <article>
          <Lock />
          <h2>Privacy</h2>
          <p>Uploaded images are processed in memory only. The frontend does not persist raw handwriting images.</p>
        </article>
        <article>
          <ShieldCheck />
          <h2>Limitations</h2>
          <p>The model recognizes digits 0–9 only. It does not recognize words, alphabets, multiple digits or arbitrary handwritten text.</p>
        </article>
      </div>
      <article className="project-card">
        <h2>Project context</h2>
        <p>InkVision AI is a professional internship project for CodeAlpha’s Machine Learning internship. It includes a reproducible CNN training pipeline, verified model artifacts, a FastAPI backend and this React frontend.</p>
        <h2>Technology stack</h2>
        <p>Python, TensorFlow, Keras, NumPy, scikit-learn, FastAPI, React, Vite, TypeScript, React Router, Recharts, Lucide React and the native Canvas API.</p>
        <h2>Developer information</h2>
        <p>Developer personal details are intentionally omitted. This project does not claim or invent any developer contact or social-media information.</p>
      </article>
    </section>
  )
}
