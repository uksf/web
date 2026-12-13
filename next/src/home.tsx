const navigation = ['Home', 'Units', 'Operations', 'Personnel', 'Recruitment', 'Command', 'Admin', 'Modpack', 'Information'];

export function Home() {
    return <><header>United Kingdom Special Forces</header><div className="layout"><nav>{navigation.map(item => <div key={item}>{item}</div>)}</nav><main><h1>Iron Wake 2</h1><p>Next main op · Operation Iron Wake</p><p>Sat 7 Nov · 19:30</p></main></div></>;
}
