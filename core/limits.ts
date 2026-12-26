export function inspectBytes(n:number,cert:boolean){
 if(!n)throw Error('empty')
 if(n>(cert?65536:5242880))throw Error('size')
}
