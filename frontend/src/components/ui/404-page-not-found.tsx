"use client";

export function NotFoundPage({onHome}:{onHome:()=>void}){
  return <main className="bg-black font-serif min-h-screen flex items-center justify-center">
    <svg className="absolute h-0 w-0" aria-hidden="true" focusable="false">
      <filter id="caveman-white-to-transparent" colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -0.8504 -2.8608 -0.2888 0 4" />
      </filter>
    </svg>
    <div className="container mx-auto">
      <div className="flex justify-center">
        <div className="w-full sm:w-10/12 md:w-8/12 text-center">
          <div className="relative h-[250px] sm:h-[350px] md:h-[400px]">
            <div aria-hidden="true" className="absolute inset-0 bg-[url(https://cdn.21st.dev/assets/mirror/35/354f63f88b57aceea4536df0c0cff0c3592aa46fe887ff910751fefc12f3e76c.gif)] bg-center bg-no-repeat bg-contain motion-reduce:hidden" style={{ filter: "url(#caveman-white-to-transparent)" }} />
            <h1 className="relative z-10 text-center text-white text-6xl sm:text-7xl md:text-8xl pt-6 sm:pt-8">404</h1>
          </div>
          <div className="relative z-10 mt-4">
            <h2 className="text-2xl text-white sm:text-3xl font-bold mb-4">Look like you're lost</h2>
            <p className="mb-6 text-white sm:mb-5">The page you are looking for is not available!</p>
            <button type="button" onClick={onHome} className="my-5 inline-flex min-h-11 items-center justify-center rounded-md bg-green-700 px-4 py-2 text-white hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">Go to Home</button>
          </div>
        </div>
      </div>
    </div>
  </main>;
}
