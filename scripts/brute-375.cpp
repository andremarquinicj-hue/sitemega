// g++ -std=c++17 -O3 -march=native scripts/brute-375.cpp -o check
// ./check < jogos.txt   (375 linhas com 6 inteiros, separados por espaços)
#include <iostream>
#include <set>
#include <cstdint>
int main(){
 uint64_t tickets[375]={};std::set<uint64_t> seen;
 for(auto &m:tickets){
  for(int i=0,x;i<6;i++){if(!(std::cin>>x)||x<1||x>60)return 2;m|=1ull<<(x-1);}
  if(__builtin_popcountll(m)!=6||!seen.insert(m).second)return 3;
 }
 int next;if(std::cin>>next)return 4;
 long long hist[376]={},q5=0,sena=0,all=0;
 for(uint64_t r=63;r<(1ull<<60);){
  int wins=0,has5=0,has6=0;
  for(auto m:tickets){int h=__builtin_popcountll(m&r);wins+=h>=4;has5|=h>=5;has6|=h==6;}
  hist[wins]++;q5+=has5;sena+=has6;all++;
  uint64_t bit=r&-r,u=r+bit;r=u|(((u^r)>>2)/bit);
 }
 std::cout<<all<<" "<<all-hist[0]<<" "<<q5<<" "<<sena<<"\n";
 for(int i=0;i<=375;i++)if(hist[i])std::cout<<i<<" "<<hist[i]<<"\n";
 return all==50063860&&sena==375?0:5;
}
